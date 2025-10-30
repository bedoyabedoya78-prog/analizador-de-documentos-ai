import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob, Content } from "@google/genai";
import { decode, decodeAudioData, getAudioContext } from '../utils/audio';

// --- Helper Functions for Audio Encoding/Decoding ---
function encode(bytes: Uint8Array) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = data[i] * 32768;
    }
    return {
        data: encode(new Uint8Array(int16.buffer)),
        mimeType: 'audio/pcm;rate=16000',
    };
}
// --- End Helper Functions ---


interface InteractiveAssistantModalProps {
    isOpen: boolean;
    onClose: () => void;
    documentContent: string;
}

type TranscriptionTurn = {
    speaker: 'user' | 'model';
    text: string;
};

type AssistantStatus = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';


const InteractiveAssistantModal: React.FC<InteractiveAssistantModalProps> = ({ isOpen, onClose, documentContent }) => {
    const [status, setStatus] = useState<AssistantStatus>('idle');
    const [transcription, setTranscription] = useState<TranscriptionTurn[]>([]);
    const [error, setError] = useState<string | null>(null);

    const sessionPromiseRef = useRef<Promise<any> | null>(null);
    const audioStreamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    
    // Refs for transcription building
    const currentInputTranscriptionRef = useRef('');
    const currentOutputTranscriptionRef = useRef('');

    // Refs for audio playback queue
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const nextStartTimeRef = useRef(0);
    const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

    const stopAllAudio = useCallback(() => {
        if (outputAudioContextRef.current) {
            for (const source of audioSourcesRef.current.values()) {
                source.stop();
                audioSourcesRef.current.delete(source);
            }
        }
        nextStartTimeRef.current = 0;
    }, []);

    const cleanup = useCallback(() => {
        console.log("Cleaning up resources...");
        stopAllAudio();

        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (mediaStreamSourceRef.current) {
            mediaStreamSourceRef.current.disconnect();
            mediaStreamSourceRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        if (audioStreamRef.current) {
            audioStreamRef.current.getTracks().forEach(track => track.stop());
            audioStreamRef.current = null;
        }
        if (sessionPromiseRef.current) {
            sessionPromiseRef.current.then(session => session.close());
            sessionPromiseRef.current = null;
        }
    }, [stopAllAudio]);


    useEffect(() => {
        if (isOpen) {
            startSession();
        } else {
            cleanup();
            setStatus('idle');
            setTranscription([]);
            setError(null);
        }

        return () => {
            if (isOpen) { // Cleanup if component unmounts while modal is open
                cleanup();
            }
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    const startSession = async () => {
        setStatus('listening');
        setTranscription([]);
        setError(null);

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioStreamRef.current = stream;
            
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const systemInstruction: Content = {
                role: 'user',
                parts: [{ text: `Eres un asistente experto y conversacional. Has analizado el siguiente documento en su totalidad. Tu tarea es responder a las preguntas del usuario sobre este documento de forma clara, concisa y útil. No te presentes en cada respuesta, solo responde directamente a la pregunta.
                
                DOCUMENTO:
                ---
                ${documentContent}
                ---
                
                Ahora, espera la pregunta del usuario.` }]
            };

            outputAudioContextRef.current = getAudioContext();

            sessionPromiseRef.current = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                config: {
                    systemInstruction,
                    responseModalities: [Modality.AUDIO],
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
                    },
                },
                callbacks: {
                    onopen: () => {
                        console.log('Session opened.');
                        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                        const source = audioContextRef.current.createMediaStreamSource(stream);
                        mediaStreamSourceRef.current = source;

                        const scriptProcessor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current = scriptProcessor;

                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const pcmBlob = createBlob(inputData);
                            sessionPromiseRef.current?.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(audioContextRef.current.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        handleServerMessage(message);
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Session error:', e);
                        setError('Ocurrió un error en la conexión. Intenta de nuevo.');
                        setStatus('error');
                        cleanup();
                    },
                    onclose: (e: CloseEvent) => {
                        console.log('Session closed.');
                        cleanup();
                    },
                }
            });

        } catch (err) {
            console.error(err);
            setError('No se pudo acceder al micrófono. Por favor, verifica los permisos.');
            setStatus('error');
        }
    };
    
    const handleServerMessage = async (message: LiveServerMessage) => {
        if (message.serverContent?.inputTranscription) {
            setStatus('processing');
            const text = message.serverContent.inputTranscription.text;
            currentInputTranscriptionRef.current += text;
        }
        if (message.serverContent?.outputTranscription) {
            setStatus('speaking');
            const text = message.serverContent.outputTranscription.text;
            currentOutputTranscriptionRef.current += text;
        }
        
        if (message.serverContent?.turnComplete) {
            const fullInput = currentInputTranscriptionRef.current.trim();
            const fullOutput = currentOutputTranscriptionRef.current.trim();

            if (fullInput) {
                 setTranscription(prev => [...prev, { speaker: 'user', text: fullInput }]);
            }
            if (fullOutput) {
                 setTranscription(prev => [...prev, { speaker: 'model', text: fullOutput }]);
            }

            currentInputTranscriptionRef.current = '';
            currentOutputTranscriptionRef.current = '';
            setStatus('listening');
        }
        
        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
        if (base64Audio) {
            setStatus('speaking');
            const outputContext = outputAudioContextRef.current;
            if (!outputContext) return;
            
            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputContext.currentTime);
            const audioBuffer = await decodeAudioData(decode(base64Audio), outputContext);
            const source = outputContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(outputContext.destination);

            source.addEventListener('ended', () => {
                audioSourcesRef.current.delete(source);
                if (audioSourcesRef.current.size === 0) {
                    setStatus('listening'); // Back to listening when all audio has played
                }
            });

            source.start(nextStartTimeRef.current);
            nextStartTimeRef.current += audioBuffer.duration;
            audioSourcesRef.current.add(source);
        }

        const interrupted = message.serverContent?.interrupted;
        if (interrupted) {
            stopAllAudio();
        }
    };

    const StatusIndicator = () => {
        let text = 'Conectando...';
        let color = 'bg-gray-400';
        let icon = <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path></svg>;

        switch (status) {
            case 'listening':
                text = 'Escuchando...';
                color = 'bg-blue-500 animate-pulse';
                break;
            case 'processing':
                text = 'Procesando...';
                color = 'bg-yellow-500';
                icon = <svg className="w-6 h-6 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>;
                break;
            case 'speaking':
                text = 'Hablando...';
                color = 'bg-green-500 speaking-pulse';
                break;
             case 'error':
                text = 'Error';
                color = 'bg-red-500';
                icon = <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>;
                break;
        }

        return (
            <div className="flex flex-col items-center justify-center gap-4">
                <div className={`w-24 h-24 rounded-full flex items-center justify-center text-white transition-colors ${color}`}>
                    {icon}
                </div>
                <p className="font-semibold text-gray-700">{text}</p>
            </div>
        );
    };

    return (
        <div
            className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
        >
            <div
                className="bg-white rounded-lg shadow-2xl w-full max-w-3xl h-[90vh] flex flex-col animate-fade-in"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="flex justify-between items-center p-4 border-b">
                    <h2 className="text-xl font-bold text-gray-800">Asistente Interactivo AI</h2>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600"
                        aria-label="Cerrar modal"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </header>

                <main className="flex-1 p-6 flex flex-col overflow-hidden">
                    {error ? (
                         <div className="flex flex-col items-center justify-center h-full text-center">
                            <StatusIndicator />
                            <p className="mt-4 bg-red-100 text-red-700 p-3 rounded-md">{error}</p>
                        </div>
                    ) : transcription.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-center text-gray-500">
                           <StatusIndicator />
                           <p className="mt-4">El asistente está listo. Haz una pregunta sobre el documento.</p>
                        </div>
                    ) : (
                        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                             {transcription.map((turn, index) => (
                                <div key={index} className={`flex ${turn.speaker === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <p className={`rounded-lg p-3 max-w-lg ${turn.speaker === 'user' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>
                                        {turn.text}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </main>
                <footer className="p-4 border-t bg-gray-50 flex items-center justify-center">
                   {status !== 'error' && <StatusIndicator />}
                </footer>
            </div>
        </div>
    );
};

export default InteractiveAssistantModal;