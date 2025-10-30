import React, { useState, useRef, useEffect } from 'react';
import { askWithGoogleSearch } from '../services/geminiService';
import Spinner from './Spinner';

interface MaestroModalProps {
    isOpen: boolean;
    onClose: () => void;
    documentContext: string;
}

// FIX: Update GroundingChunk type to match the @google/genai library. This resolves the type error by making `web`, `uri`, and `title` optional.
type GroundingChunk = {
    web?: {
        uri?: string;
        title?: string;
    }
}

type ConversationTurn = {
    question: string;
    answer: string;
    sources: GroundingChunk[];
}

const MaestroModal: React.FC<MaestroModalProps> = ({ isOpen, onClose, documentContext }) => {
    const [question, setQuestion] = useState<string>('');
    const [conversation, setConversation] = useState<ConversationTurn[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const endOfMessagesRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen) {
            // Reset state when modal opens
            setConversation([]);
            setQuestion('');
            setError(null);
        }
    }, [isOpen]);

    useEffect(() => {
        endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [conversation]);

    if (!isOpen) return null;

    const handleAsk = async () => {
        if (!question.trim() || isLoading) return;

        setIsLoading(true);
        setError(null);
        
        // Optimistically add the question to the UI
        const currentQuestion = question;
        setQuestion('');


        try {
            const response = await askWithGoogleSearch(currentQuestion, documentContext);
            const answer = response.text;
            const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

            setConversation(prev => [...prev, { question: currentQuestion, answer, sources }]);

        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div
            className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="maestro-title"
        >
            <div
                className="bg-white rounded-lg shadow-2xl w-full max-w-3xl h-[90vh] flex flex-col animate-fade-in"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="flex justify-between items-center p-4 border-b">
                    <h2 id="maestro-title" className="text-xl font-bold text-gray-800">Preguntar al Maestro AI</h2>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600"
                        aria-label="Cerrar modal"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </header>

                <main className="flex-1 p-6 overflow-y-auto space-y-6">
                    {conversation.length === 0 && (
                        <div className="text-center text-gray-500">
                           <p>Haz una pregunta sobre el tema de tu documento para obtener un análisis más profundo con información de la web.</p>
                        </div>
                    )}
                    {conversation.map((turn, index) => (
                        <div key={index} className="space-y-4">
                            {/* Question */}
                            <div className="flex justify-end">
                                <p className="bg-blue-100 text-blue-800 rounded-lg p-3 max-w-lg">
                                    {turn.question}
                                </p>
                            </div>
                            {/* Answer */}
                            <div className="bg-gray-100 text-gray-800 rounded-lg p-3 max-w-full">
                                <p className="whitespace-pre-wrap">{turn.answer}</p>
                                {turn.sources.length > 0 && (
                                     <div className="mt-4 pt-3 border-t border-gray-300">
                                        <h4 className="text-sm font-semibold text-gray-600 mb-2">Fuentes:</h4>
                                        <ul className="list-disc list-inside space-y-1">
                                            {/* FIX: Filter for sources with a valid web uri to prevent runtime errors and ensure links are valid. */}
                                            {turn.sources.filter(source => source.web?.uri).map((source, idx) => (
                                                <li key={idx} className="text-xs">
                                                    <a href={source.web!.uri} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                                        {source.web!.title || source.web!.uri}
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                     {isLoading && (
                        <div className="flex justify-center items-center p-4">
                            <Spinner />
                            <p className="ml-2 text-gray-600">El Maestro AI está investigando...</p>
                        </div>
                    )}
                     {error && (
                        <div className="bg-red-100 text-red-800 rounded-lg p-3">
                            <strong>Error:</strong> {error}
                        </div>
                    )}
                    <div ref={endOfMessagesRef} />
                </main>

                <footer className="p-4 border-t bg-gray-50">
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
                            placeholder="Escribe tu pregunta aquí..."
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            disabled={isLoading}
                        />
                        <button
                            onClick={handleAsk}
                            disabled={isLoading || !question.trim()}
                            className="px-6 py-2 bg-purple-500 hover:bg-purple-600 rounded-lg text-white font-semibold transition-colors disabled:bg-purple-300 disabled:cursor-not-allowed"
                        >
                            {isLoading ? <Spinner color="text-white" /> : 'Enviar'}
                        </button>
                    </div>
                </footer>
            </div>
        </div>
    );
};

export default MaestroModal;