import { GoogleGenAI, Modality, Type, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
    throw new Error("La variable de entorno API_KEY no está configurada.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const generateContent = async (prompt: string): Promise<string> => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });
        return response.text;
    } catch (error) {
        console.error("Error al generar contenido:", error);
        throw new Error("No se pudo conectar con la API de Gemini. Verifica tu clave de API y la conexión a internet.");
    }
};

const generateEvaluation = async (text: string): Promise<{ question: string; answer: string; }[]> => {
    const prompt = `Actúa como un profesor creando un examen. Basándote en el siguiente texto, genera 5 preguntas de evaluación con sus respectivas respuestas. Las preguntas deben cubrir los aspectos más importantes del texto.
    
Texto:
---
${text}
---
`;
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            question: {
                                type: Type.STRING,
                                description: "La pregunta de evaluación."
                            },
                            answer: {
                                type: Type.STRING,
                                description: "La respuesta a la pregunta."
                            }
                        },
                        required: ["question", "answer"]
                    }
                }
            }
        });

        const jsonText = response.text.trim();
        const result = JSON.parse(jsonText);
        return Array.isArray(result) ? result : [];

    } catch (error) {
        console.error("Error al generar la evaluación:", error);
        // Devolver un array vacío como fallback en caso de error
        return [];
    }
};


export const analyzeText = async (text: string): Promise<{ generalSummary: string; shortSummary: string; keyPoints: string; evaluation: { question: string; answer: string; }[]; }> => {
    const generalSummaryPrompt = `Proporciona un resumen general y completo del siguiente texto. Asegúrate de capturar los temas principales y los argumentos de apoyo de manera detallada:\n\n---\n${text}`;
    const shortSummaryPrompt = `Crea un resumen muy breve (TL;DR) de una o dos frases del siguiente texto:\n\n---\n${text}`;
    const keyPointsPrompt = `Extrae los puntos clave o las ideas más importantes del siguiente texto. Devuelve el resultado como una lista de viñetas en formato Markdown, donde cada punto comience con un asterisco (*).\n\n---\n${text}`;

    try {
        const [generalSummary, shortSummary, keyPoints, evaluation] = await Promise.all([
            generateContent(generalSummaryPrompt),
            generateContent(shortSummaryPrompt),
            generateContent(keyPointsPrompt),
            generateEvaluation(text)
        ]);

        return { generalSummary, shortSummary, keyPoints, evaluation };
    } catch (error) {
        console.error("Error al analizar el texto:", error);
        throw error;
    }
};

export const askWithGoogleSearch = async (question: string, context: string): Promise<GenerateContentResponse> => {
    const prompt = `Basado en el tema principal del siguiente texto de referencia, y utilizando información actualizada y detallada de la web, responde a la siguiente pregunta.

Texto de referencia para dar contexto del tema:
---
${context}
---

Pregunta del usuario:
---
${question}
---
`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }],
            },
        });
        return response;
    } catch (error) {
        console.error("Error al generar contenido con búsqueda de Google:", error);
        throw new Error("No se pudo conectar con la API de Gemini para la búsqueda web.");
    }
};

export const textToSpeech = async (text: string): Promise<string> => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
            throw new Error("La respuesta de la API no contenía datos de audio.");
        }
        return base64Audio;
    } catch (error) {
        console.error("Error en la conversión de texto a voz:", error);
        throw new Error("No se pudo convertir el texto a audio.");
    }
};
