import React, { useState } from 'react';
import { analyzeText } from './services/geminiService';
import Spinner from './components/Spinner';
import GithubIcon from './components/GithubIcon';
import FileUpload from './components/FileUpload';
import { readFileContent } from './utils/fileReader';
import SkeletonLoader from './components/SkeletonLoader';
import AudioPlayer from './components/AudioPlayer';
import DownloadTextIcon from './components/DownloadTextIcon';
import DownloadAudioIcon from './components/DownloadAudioIcon';
import { createWavBlob } from './utils/audio';
import EvaluationModal from './components/EvaluationModal';
import MaestroModal from './components/MaestroModal';
import InteractiveAssistantModal from './components/InteractiveAssistantModal'; // Importar el Asistente

type EvaluationData = { question: string; answer: string; };

const AnalysisResults: React.FC<{ general: string; short: string; keys: string; isLoading: boolean; }> = ({ general, short, keys, isLoading }) => {
    const [activeTab, setActiveTab] = useState<'general' | 'short' | 'keys'>('general');
    const [generatedAudio, setGeneratedAudio] = useState<{
        general: AudioBuffer | null;
        short: AudioBuffer | null;
        keys: AudioBuffer | null;
    }>({ general: null, short: null, keys: null });

    const keyPointsForSpeech = keys.replace(/[*|-]/g, '').replace(/\n\s*\n/g, '\n').trim();

    const handleTextDownload = (content: string, filename: string) => {
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleAudioDownload = (audioBuffer: AudioBuffer | null, filename: string) => {
        if (!audioBuffer) return;
        const wavBlob = createWavBlob(new Uint8Array(audioBuffer.getChannelData(0).buffer), audioBuffer.sampleRate, 1);
        const url = URL.createObjectURL(wavBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const renderKeyPoints = (text: string) => {
        if (!text && !isLoading) return null;
        return (
            <ul className="list-disc list-inside space-y-2">
                {text.split('\n')
                    .map(line => line.trim())
                    .filter(line => line.startsWith('*') || line.startsWith('-'))
                    .map((item, index) => (
                        <li key={index}>{item.substring(1).trim()}</li>
                    ))}
            </ul>
        );
    };

    const tabStyles = "flex items-center gap-2 px-4 py-2 rounded-t-lg font-semibold transition-colors duration-300 focus:outline-none focus-within:ring-2 focus-within:ring-blue-500 whitespace-nowrap";
    const activeTabStyles = "bg-white text-blue-600";
    const inactiveTabStyles = "bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700";

    const renderTabContent = () => {
        if (isLoading) return <SkeletonLoader />;

        const contentMap = {
            general: {
                content: general,
                audio: generatedAudio.general,
                component: <p>{general}</p>,
                filename: 'resumen-general'
            },
            short: {
                content: short,
                audio: generatedAudio.short,
                component: <p>{short}</p>,
                filename: 'resumen-corto'
            },
            keys: {
                content: keys,
                audio: generatedAudio.keys,
                component: renderKeyPoints(keys),
                filename: 'puntos-clave'
            },
        };

        const currentContent = contentMap[activeTab];

        return (
            <div className="relative">
                <div className="absolute top-0 right-0 flex items-center space-x-2 p-2">
                    <button
                        onClick={() => handleTextDownload(currentContent.content, `${currentContent.filename}.txt`)}
                        className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-200 rounded-full transition-colors"
                        aria-label="Descargar texto"
                        title="Descargar texto"
                    >
                        <DownloadTextIcon />
                    </button>
                    <button
                        onClick={() => handleAudioDownload(currentContent.audio, `${currentContent.filename}.wav`)}
                        disabled={!currentContent.audio}
                        className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-200 rounded-full transition-colors disabled:text-gray-300 disabled:bg-transparent disabled:cursor-not-allowed"
                        aria-label="Descargar audio"
                        title={currentContent.audio ? "Descargar audio" : "Reproduce el audio para activar la descarga"}
                    >
                        <DownloadAudioIcon />
                    </button>
                </div>
                {currentContent.component}
            </div>
        );
    };

    return (
        <div className="mt-6 w-full">
            <div className="border-b border-gray-200">
                <nav className="flex space-x-2" aria-label="Tabs">
                    <button
                        onClick={() => setActiveTab('general')}
                        className={`${tabStyles} ${activeTab === 'general' ? activeTabStyles : inactiveTabStyles}`}
                        aria-selected={activeTab === 'general'}
                    >
                        <span>Resumen General</span>
                        {!isLoading && general && <AudioPlayer textToConvert={general} onAudioGenerated={(buffer) => setGeneratedAudio(prev => ({ ...prev, general: buffer }))} />}
                    </button>
                    <button
                        onClick={() => setActiveTab('short')}
                        className={`${tabStyles} ${activeTab === 'short' ? activeTabStyles : inactiveTabStyles}`}
                        aria-selected={activeTab === 'short'}
                    >
                       <span>Resumen Corto</span>
                       {!isLoading && short && <AudioPlayer textToConvert={short} onAudioGenerated={(buffer) => setGeneratedAudio(prev => ({ ...prev, short: buffer }))} />}
                    </button>
                    <button
                        onClick={() => setActiveTab('keys')}
                        className={`${tabStyles} ${activeTab === 'keys' ? activeTabStyles : inactiveTabStyles}`}
                        aria-selected={activeTab === 'keys'}
                    >
                        <span>Puntos Clave</span>
                        {!isLoading && keys && <AudioPlayer textToConvert={keyPointsForSpeech} onAudioGenerated={(buffer) => setGeneratedAudio(prev => ({ ...prev, keys: buffer }))} />}
                    </button>
                </nav>
            </div>
            <div className="bg-white p-4 pt-12 rounded-b-lg border border-t-0 border-gray-200 min-h-[200px] max-h-64 overflow-y-auto whitespace-pre-wrap text-left text-gray-800">
                {renderTabContent()}
            </div>
        </div>
    );
};


const App: React.FC = () => {
    const [fileInfo, setFileInfo] = useState<{ name: string; size: string; } | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [loadingMessage, setLoadingMessage] = useState<string>('');
    const [error, setError] = useState<string | null>(null);
    const [documentContent, setDocumentContent] = useState<string>('');
    const [analysisResult, setAnalysisResult] = useState<{ general: string; short: string; keys: string; evaluation: EvaluationData[] } | null>(null);
    const [isEvaluationModalOpen, setIsEvaluationModalOpen] = useState<boolean>(false);
    const [isMaestroModalOpen, setIsMaestroModalOpen] = useState<boolean>(false);
    const [isAssistantModalOpen, setIsAssistantModalOpen] = useState<boolean>(false); // Asistente Interactivo

    const handleFileSelect = async (file: File) => {
        setIsLoading(true);
        setLoadingMessage('Leyendo archivo...');
        setError(null);
        setAnalysisResult(null);
        setFileInfo(null);
        setDocumentContent('');
        setIsEvaluationModalOpen(false);
        setIsMaestroModalOpen(false);
        setIsAssistantModalOpen(false);

        try {
            const content = await readFileContent(file);
            setDocumentContent(content); // Guardar el contenido original

            const fileSize = file.size > 1024 * 1024 
                ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                : `${(file.size / 1024).toFixed(2)} KB`;
            
            setFileInfo({ name: file.name, size: fileSize });
            setLoadingMessage('Analizando documento...');

            const { generalSummary, shortSummary, keyPoints, evaluation } = await analyzeText(content);
            setAnalysisResult({
                general: generalSummary,
                short: shortSummary,
                keys: keyPoints,
                evaluation: evaluation,
            });

        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : 'Ocurrió un error en el proceso.');
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    };
    
    const handleReset = () => {
        setFileInfo(null);
        setAnalysisResult(null);
        setError(null);
        setDocumentContent('');
        setIsEvaluationModalOpen(false);
        setIsMaestroModalOpen(false);
        setIsAssistantModalOpen(false);
    };

    const renderContent = () => {
        if (error) {
            return (
                <div className="animate-fade-in text-center">
                    <div className="bg-red-100 border border-red-300 text-red-800 px-4 py-3 rounded-lg">
                        <strong>Error:</strong> {error}
                    </div>
                    <button
                        onClick={handleReset}
                        className="w-full mt-4 px-6 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-gray-700 font-semibold transition-colors"
                    >
                        Intentar de nuevo
                    </button>
                </div>
            );
        }
        
        if (analysisResult) {
            return (
               <div className="animate-fade-in">
                    <AnalysisResults
                        general={analysisResult.general}
                        short={analysisResult.short}
                        keys={analysisResult.keys}
                        isLoading={false}
                    />
                     <div className="w-full mt-4 flex flex-col sm:flex-row gap-2">
                        <button
                            onClick={() => setIsAssistantModalOpen(true)}
                            className="w-full sm:w-auto flex-grow px-6 py-3 bg-gradient-to-r from-green-500 to-teal-500 text-white font-bold rounded-lg shadow-lg transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-2"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line></svg>
                            Asistente Interactivo AI
                        </button>
                     </div>
                     <div className="w-full mt-2 flex flex-col sm:flex-row gap-2">
                         {analysisResult.evaluation.length > 0 && (
                            <button
                                onClick={() => setIsEvaluationModalOpen(true)}
                                className="w-full sm:w-auto flex-grow px-6 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-white font-semibold transition-colors"
                            >
                                Ver Evaluación Didáctica
                            </button>
                        )}
                        <button
                            onClick={() => setIsMaestroModalOpen(true)}
                            className="w-full sm:w-auto flex-grow px-6 py-2 bg-purple-500 hover:bg-purple-600 rounded-lg text-white font-semibold transition-colors"
                        >
                            Preguntar al Maestro AI
                        </button>
                        <button
                            onClick={handleReset}
                            className="w-full sm:w-auto flex-grow px-6 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-gray-700 font-semibold transition-colors"
                        >
                            Analizar otro documento
                        </button>
                     </div>
               </div>
            );
        }

        if (isLoading) {
             return (
                <div className="animate-fade-in text-center">
                    <p className="text-gray-600 mb-4">{loadingMessage}</p>
                    <AnalysisResults general="" short="" keys="" isLoading={true} />
                </div>
            );
        }
        
        return <FileUpload onFileSelect={handleFileSelect} disabled={isLoading} />;
    };

    return (
        <div className="min-h-screen bg-gray-100 text-gray-800 flex flex-col items-center justify-center font-sans p-4">
            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl p-6 md:p-8 space-y-6 transform transition-all duration-500">
                <header className="text-center">
                    <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-500 to-purple-600">
                        Analizador de Documentos AI
                    </h1>
                    <p className="text-gray-600 mt-2">
                        Sube un archivo para obtener un resumen general, corto y los puntos clave.
                    </p>
                </header>
                
                {renderContent()}

            </div>
             <footer className="text-center mt-8 text-gray-600">
                <p>Construido con React, Tailwind CSS y la API de Gemini.</p>
                <a href="https://github.com/google/genai-js" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-gray-900 transition-colors mt-2">
                    <GithubIcon />
                    <span>Ver en GitHub</span>
                </a>
            </footer>

            {analysisResult && (
                <>
                    <EvaluationModal
                        isOpen={isEvaluationModalOpen}
                        onClose={() => setIsEvaluationModalOpen(false)}
                        data={analysisResult.evaluation}
                    />
                    <MaestroModal
                        isOpen={isMaestroModalOpen}
                        onClose={() => setIsMaestroModalOpen(false)}
                        documentContext={analysisResult.short}
                    />
                    <InteractiveAssistantModal 
                        isOpen={isAssistantModalOpen}
                        onClose={() => setIsAssistantModalOpen(false)}
                        documentContent={documentContent}
                    />
                </>
            )}
        </div>
    );
};

export default App;