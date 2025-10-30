import * as mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';

// Configura la ruta del worker para pdf.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://aistudiocdn.com/pdfjs-dist@5.4.296/build/pdf.worker.js`;

const readTxtFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            resolve(event.target?.result as string);
        };
        reader.onerror = (error) => {
            reject(new Error('Error al leer el archivo de texto.'));
        };
        reader.readAsText(file);
    });
};

const readDocxFile = (file: File): Promise<string> => {
     return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const arrayBuffer = event.target?.result;
                if (!(arrayBuffer instanceof ArrayBuffer)) {
                    throw new Error('No se pudo leer el contenido del archivo DOCX.');
                }
                const result = await mammoth.extractRawText({ arrayBuffer });
                resolve(result.value);
            } catch (error) {
                console.error("Error al procesar DOCX:", error);
                reject(new Error('No se pudo extraer el texto del archivo DOCX.'));
            }
        };
        reader.onerror = (error) => {
            reject(new Error('Error al leer el archivo DOCX.'));
        };
        reader.readAsArrayBuffer(file);
    });
};

const readPdfFile = async (file: File): Promise<string> => {
    try {
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({data: arrayBuffer});
        const pdf = await loadingTask.promise;
        let textContent = '';
        
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const text = await page.getTextContent();
            const pageText = text.items.map(item => 'str' in item ? item.str : '').join(' ');
            textContent += pageText + '\n';
        }
        return textContent;
    } catch (error) {
        console.error("Error al procesar PDF:", error);
        throw new Error('No se pudo extraer el texto del archivo PDF.');
    }
};

export const readFileContent = async (file: File): Promise<string> => {
    const extension = file.name.split('.').pop()?.toLowerCase();
    
    switch(extension) {
        case 'txt':
            return readTxtFile(file);
        case 'docx':
            return readDocxFile(file);
        case 'pdf':
            return readPdfFile(file);
        default:
            throw new Error('Tipo de archivo no soportado. Por favor, sube un archivo .txt, .docx, o .pdf.');
    }
};