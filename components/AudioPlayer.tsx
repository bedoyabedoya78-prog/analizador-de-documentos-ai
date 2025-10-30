import React, { useState, useRef, useCallback, useEffect } from 'react';
import { textToSpeech } from '../services/geminiService';
import { getAudioContext, decode, decodeAudioData, audioPlaybackManager } from '../utils/audio';
import Spinner from './Spinner';
import PlayIcon from './PlayIcon';
import StopIcon from './StopIcon';

interface AudioPlayerProps {
    textToConvert: string;
    onAudioGenerated?: (audioBuffer: AudioBuffer) => void;
}

const AudioPlayer: React.FC<AudioPlayerProps> = ({ textToConvert, onAudioGenerated }) => {
    const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
    const [error, setError] = useState<string | null>(null);
    const audioBufferRef = useRef<AudioBuffer | null>(null);

    const stopPlayback = useCallback(() => {
        audioPlaybackManager.stop();
    }, []);
    
    useEffect(() => {
        return () => {
            if (status === 'playing') {
                stopPlayback();
            }
        };
    }, [status, stopPlayback]);

    const handlePlay = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();

        if (status === 'playing') {
            stopPlayback();
            return;
        }

        try {
            let bufferToPlay = audioBufferRef.current;

            if (!bufferToPlay) {
                setStatus('loading');
                setError(null);
                const audioContext = getAudioContext();
                const base64Audio = await textToSpeech(textToConvert);
                const decodedAudio = decode(base64Audio);
                bufferToPlay = await decodeAudioData(decodedAudio, audioContext);
                audioBufferRef.current = bufferToPlay;
                onAudioGenerated?.(bufferToPlay); // Notificar al padre que el audio está listo
            }
            
            setStatus('playing');
            audioPlaybackManager.play(bufferToPlay, () => {
                setStatus('idle');
            });

        } catch (err) {
            console.error(err);
            const errorMessage = err instanceof Error ? err.message : 'Error desconocido al reproducir audio.';
            setError(errorMessage);
            setStatus('error');
            audioPlaybackManager.stop();
        }
    };

    const renderButtonContent = () => {
        switch (status) {
            case 'loading':
                return <Spinner color="text-current" />;
            case 'playing':
                return <StopIcon />;
            case 'idle':
            case 'error':
            default:
                return <PlayIcon />;
        }
    };

    if (status === 'error') {
        return <p className="text-xs text-red-500" title={error || ''}>Error</p>;
    }

    return (
        <button
            onClick={handlePlay}
            disabled={status === 'loading'}
            className="flex items-center justify-center p-1 rounded-full bg-transparent hover:bg-gray-300/50 disabled:bg-transparent disabled:cursor-not-allowed text-current transition-colors focus:outline-none focus:ring-1 focus:ring-blue-500"
            aria-label={status === 'playing' ? 'Detener audio' : 'Reproducir audio'}
        >
            {renderButtonContent()}
        </button>
    );
};

export default AudioPlayer;