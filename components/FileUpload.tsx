import React, { useRef } from 'react';

interface FileUploadProps {
    onFileSelect: (file: File) => void;
    disabled: boolean;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileSelect, disabled }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            onFileSelect(file);
        }
        // Resetear el input para permitir subir el mismo archivo de nuevo
        if(event.target) {
            event.target.value = '';
        }
    };

    const handleClick = () => {
        fileInputRef.current?.click();
    };

    return (
        <div className="w-full text-center">
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".txt,.docx,.pdf"
                disabled={disabled}
            />
            <div 
                onClick={handleClick}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleClick()}
                className="p-8 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 hover:border-gray-400 transition-colors duration-300 flex flex-col items-center justify-center"
            >
                <div 
                    className="px-8 py-4 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-bold rounded-lg shadow-lg transform hover:scale-105 transition-all duration-300"
                >
                    Seleccionar Archivo
                </div>
                <p className="mt-4 text-sm text-gray-500">
                    o arrastra y suelta un archivo aquí
                </p>
                <p className="mt-1 text-xs text-gray-600">
                    Soportado: PDF, DOCX, TXT
                </p>
            </div>
        </div>
    );
};

export default FileUpload;