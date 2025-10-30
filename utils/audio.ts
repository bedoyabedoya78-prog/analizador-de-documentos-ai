// Singleton AudioContext para evitar crear múltiples instances
let audioContext: AudioContext | null = null;

export const getAudioContext = (): AudioContext => {
    if (!audioContext || audioContext.state === 'closed') {
        audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
            sampleRate: 24000, // La API de TTS de Gemini devuelve audio a 24kHz
        });
    }
    return audioContext;
};

// --- Gestor de Reproducción de Audio Centralizado ---
interface AudioPlaybackManager {
    currentSource: AudioBufferSourceNode | null;
    currentOnEnded: (() => void) | null;
    stop: () => void;
    play: (buffer: AudioBuffer, onEndedCallback: () => void) => void;
}

export const audioPlaybackManager: AudioPlaybackManager = {
    currentSource: null,
    currentOnEnded: null,

    stop: function() {
        if (this.currentSource) {
            this.currentSource.onended = null; // Evitar que el callback se dispare al detener manualmente
            this.currentSource.stop();
            this.currentSource = null;
        }
        if (this.currentOnEnded) {
            this.currentOnEnded(); // Llama al callback de la instancia anterior para resetear su UI
            this.currentOnEnded = null;
        }
    },
    
    play: async function(buffer: AudioBuffer, onEndedCallback: () => void) {
        this.stop(); // Detener cualquier audio que se esté reproduciendo actualmente

        const audioContext = getAudioContext();
        if (audioContext.state === 'suspended') {
            await audioContext.resume();
        }

        const source = audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContext.destination);

        this.currentOnEnded = onEndedCallback;
        source.onended = () => {
            if (this.currentSource === source) {
                this.currentOnEnded?.();
                this.currentSource = null;
                this.currentOnEnded = null;
            }
        };

        source.start(0);
        this.currentSource = source;
    }
};
// --- Fin del Gestor ---


export const decode = (base64: string): Uint8Array => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export const decodeAudioData = async (
  data: Uint8Array,
  ctx: AudioContext,
): Promise<AudioBuffer> => {
  const sampleRate = 24000;
  const numChannels = 1;
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    channelData[i] = dataInt16[i] / 32768.0;
  }
  
  return buffer;
};

// Nueva función para crear un Blob de archivo WAV a partir de datos PCM
export const createWavBlob = (pcmData: Uint8Array, sampleRate: number, numChannels: number): Blob => {
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);
    const dataSize = pcmData.length;
    const fileSize = 36 + dataSize;

    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // Escribir el encabezado RIFF
    writeString(view, 0, 'RIFF');
    view.setUint32(4, fileSize, true);
    writeString(view, 8, 'WAVE');

    // Escribir el sub-chunk 'fmt '
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true); // Tamaño del sub-chunk
    view.setUint16(20, 1, true); // Formato de audio (1 para PCM)
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);

    // Escribir el sub-chunk 'data'
    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    // Escribir los datos PCM
    new Uint8Array(buffer, 44).set(pcmData);

    return new Blob([buffer], { type: 'audio/wav' });
};

const writeString = (view: DataView, offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
};