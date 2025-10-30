import React, { useState } from 'react';
import DownloadTextIcon from './DownloadTextIcon';

type EvaluationData = { question: string; answer: string; };

interface EvaluationModalProps {
    isOpen: boolean;
    onClose: () => void;
    data: EvaluationData[];
}

const EvaluationModal: React.FC<EvaluationModalProps> = ({ isOpen, onClose, data }) => {
    const [openQuestions, setOpenQuestions] = useState<Set<number>>(new Set());

    if (!isOpen) return null;

    const toggleQuestion = (index: number) => {
        setOpenQuestions(prev => {
            const newSet = new Set(prev);
            if (newSet.has(index)) {
                newSet.delete(index);
            } else {
                newSet.add(index);
            }
            return newSet;
        });
    };

    const handleDownload = () => {
        const textToSave = data.map((item, index) =>
            `Pregunta ${index + 1}:\n${item.question}\n\nRespuesta ${index + 1}:\n${item.answer}`
        ).join('\n\n---\n\n');

        const blob = new Blob([textToSave], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'evaluacion-didactica.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const ChevronIcon = ({ isOpen }: { isOpen: boolean }) => (
        <svg className={`w-3 h-3 text-gray-500 transform transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
    );

    return (
        <div
            className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center p-4"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="evaluation-title"
        >
            <div
                className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-fade-in"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="flex justify-between items-center p-4 border-b">
                    <h2 id="evaluation-title" className="text-xl font-bold text-gray-800">Evaluación Didáctica</h2>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleDownload}
                            className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-200 rounded-full transition-colors"
                            aria-label="Descargar evaluación"
                            title="Descargar evaluación"
                        >
                            <DownloadTextIcon />
                        </button>
                        <button
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-600"
                            aria-label="Cerrar modal"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>
                    </div>
                </header>

                <main className="p-6 overflow-y-auto">
                    {data && data.length > 0 ? (
                        <div className="border border-gray-200 rounded-lg">
                            {data.map((item, index) => {
                                const isOpen = openQuestions.has(index);
                                return (
                                <div key={index} className={index < data.length - 1 ? "border-b border-gray-200" : ""}>
                                    <button
                                        onClick={() => toggleQuestion(index)}
                                        className="w-full flex justify-between items-center px-4 py-2 text-left text-gray-700 hover:bg-gray-50 focus:outline-none focus:bg-gray-100 transition-colors"
                                        aria-expanded={isOpen}
                                    >
                                        <span className="font-semibold pr-4">{index + 1}. {item.question}</span>
                                        <span className="flex-shrink-0 ml-2">
                                            <ChevronIcon isOpen={isOpen} />
                                        </span>
                                    </button>
                                    <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isOpen ? 'max-h-[500px]' : 'max-h-0'}`}>
                                      <div className="px-4 pt-0 pb-3 bg-gray-50">
                                        <p className="text-gray-600 border-l-4 border-blue-400 pl-4 pt-1 pb-2">
                                            {item.answer}
                                        </p>
                                      </div>
                                    </div>
                                </div>
                            )})}
                        </div>
                    ) : (
                         <p className="text-gray-500 text-center">No se pudo generar una evaluación para este documento.</p>
                    )}
                </main>

                <footer className="p-4 border-t bg-gray-50 text-right">
                    <button
                        onClick={onClose}
                        className="px-6 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-gray-700 font-semibold transition-colors"
                    >
                        Cerrar
                    </button>
                </footer>
            </div>
        </div>
    );
};

export default EvaluationModal;