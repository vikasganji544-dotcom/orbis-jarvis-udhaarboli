export interface NativeMicCallbacks {
  onVolume: (rms: number) => void;
  onAudioReady: (audioBase64: string, mimeType: string, wavBlob: Blob) => void;
  onIgnored: (reason: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface NativeMicStartOptions extends NativeMicCallbacks {
  deviceId?: string;
}

export interface VoiceInputCallbacks {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    };
    reader.onerror = () => reject(new Error('Failed to encode WAV blob'));
    reader.readAsDataURL(blob);
  });
}

function downsampleTo16kHz(samples: Float32Array, inputSampleRate: number): Float32Array {
  const targetRate = 16000;
  if (inputSampleRate === targetRate) {
    return samples;
  }
  const ratio = inputSampleRate / targetRate;
  const newLength = Math.round(samples.length / ratio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < samples.length; i++) {
      accum += samples[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function encodeWav16kHzMono(samples16k: Float32Array): Blob {
  const buffer = new ArrayBuffer(44 + samples16k.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples16k.length * 2, true);
  writeString(8, 'WAVE');

  // fmt subchunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, 16000, true); // Sample rate
  view.setUint32(28, 16000 * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample

  // data subchunk
  writeString(36, 'data');
  view.setUint32(40, samples16k.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples16k.length; i++) {
    const s = Math.max(-1, Math.min(1, samples16k[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Native Electron PCM WAV recorder (16kHz, mono, 16-bit PCM).
 * Eliminates WebM header/frame corruption and enforces a strict speech energy gate.
 */
export class NativeMicRecorder {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private maxWaitTimer: ReturnType<typeof setTimeout> | null = null;
  private pcmChunks: Float32Array[] = [];
  private isStopping = false;
  private startTime = 0;
  private sampleRate = 48000;
  private peakRms = 0;
  private hadSustainedSpeech = false;
  private speechAccumMs = 0;
  private lastSpeechTime = 0;
  private callbacks: NativeMicCallbacks | null = null;

  isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof AudioContext !== 'undefined'
    );
  }

  async start(options: NativeMicStartOptions): Promise<void> {
    if (!this.isSupported()) {
      options.onError('Microphone capture not supported in this environment.');
      options.onEnd();
      return;
    }

    this.cleanup();
    this.callbacks = options;
    this.pcmChunks = [];
    this.isStopping = false;
    this.peakRms = 0;
    this.hadSustainedSpeech = false;
    this.speechAccumMs = 0;

    try {
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      };
      if (options.deviceId) {
        audioConstraints.deviceId = { exact: options.deviceId };
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      this.stream = stream;

      const audioCtx = new AudioContext();
      this.audioCtx = audioCtx;
      this.sampleRate = audioCtx.sampleRate;

      const source = audioCtx.createMediaStreamSource(stream);
      this.sourceNode = source;

      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      this.processorNode = processor;

      this.startTime = performance.now();
      this.lastSpeechTime = this.startTime;

      const SPEECH_THRESHOLD = 0.025;
      const SUSTAINED_SPEECH_MS = 300;
      const SILENCE_TIMEOUT_MS = 1300;

      processor.onaudioprocess = (event) => {
        if (this.isStopping) return;

        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        this.pcmChunks.push(copy);

        let sumSquares = 0;
        for (let i = 0; i < input.length; i++) {
          sumSquares += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSquares / input.length);
        if (rms > this.peakRms) {
          this.peakRms = rms;
        }

        const normalizedVol = Math.min(1, rms * 6.5);
        this.callbacks?.onVolume(normalizedVol);

        const now = performance.now();
        const chunkMs = (input.length / this.sampleRate) * 1000;

        if (rms > SPEECH_THRESHOLD) {
          this.speechAccumMs += chunkMs;
          if (this.speechAccumMs >= SUSTAINED_SPEECH_MS) {
            this.hadSustainedSpeech = true;
            this.lastSpeechTime = now;
          }
        } else if (this.hadSustainedSpeech && now - this.lastSpeechTime >= SILENCE_TIMEOUT_MS) {
          void this.finishRecording();
        }
      };

      source.connect(processor);
      processor.connect(audioCtx.destination);

      // Safety timeout if user never speaks
      this.maxWaitTimer = setTimeout(() => {
        if (!this.hadSustainedSpeech && !this.isStopping) {
          void this.finishRecording();
        }
      }, 7500);
    } catch (err) {
      this.cleanup();
      options.onError(err instanceof Error ? err.message : 'Microphone access denied.');
      options.onEnd();
    }
  }

  stop(): void {
    if (!this.isStopping && this.audioCtx) {
      void this.finishRecording();
    } else {
      this.cleanup();
    }
  }

  private async finishRecording(): Promise<void> {
    if (this.isStopping) return;
    this.isStopping = true;

    const durationMs = performance.now() - this.startTime;
    const chunks = [...this.pcmChunks];
    const peak = this.peakRms;
    const rate = this.sampleRate;
    const cbs = this.callbacks;

    cbs?.onVolume(0);
    this.cleanup();

    // Strict speech energy gate: >= 0.5s AND peak RMS > 0.035
    if (durationMs < 500 || peak <= 0.035 || chunks.length === 0) {
      cbs?.onIgnored('No voice detected — check mic in Settings');
      cbs?.onEnd();
      return;
    }

    try {
      const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
      const merged = new Float32Array(totalLength);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.length;
      }

      const downsampled = downsampleTo16kHz(merged, rate);
      const wavBlob = encodeWav16kHzMono(downsampled);
      const base64 = await blobToBase64(wavBlob);
      cbs?.onAudioReady(base64, 'audio/wav', wavBlob);
    } catch (err) {
      cbs?.onError(err instanceof Error ? err.message : 'WAV encoding failed.');
      cbs?.onEnd();
    }
  }

  private cleanup(): void {
    if (this.maxWaitTimer) {
      clearTimeout(this.maxWaitTimer);
      this.maxWaitTimer = null;
    }
    if (this.processorNode) {
      try {
        this.processorNode.disconnect();
        this.processorNode.onaudioprocess = null;
      } catch {
        // Ignore
      }
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore
      }
      this.sourceNode = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.pcmChunks = [];
  }
}

/**
 * Optional plug-and-play adapter for Wispr Flow WebSocket API (`/ws`).
 */
export class WisprFlowVoiceInput {
  private ws: WebSocket | null = null;
  private wsUrl: string;
  private apiKey: string;

  constructor(wsUrl = 'ws://localhost:8000/ws', apiKey = '') {
    this.wsUrl = wsUrl;
    this.apiKey = apiKey;
  }

  isSupported(): boolean {
    return typeof WebSocket !== 'undefined';
  }

  start(lang: 'en-IN' | 'hi-IN', callbacks: VoiceInputCallbacks): void {
    this.stop();
    try {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'start', lang, apiKey: this.apiKey }));
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'interim' && msg.text) {
            callbacks.onInterim(msg.text);
          } else if (msg.type === 'final' && msg.text) {
            callbacks.onFinal(msg.text);
            this.stop();
          }
        } catch {
          // Ignore malformed frames
        }
      };
      ws.onerror = () => {
        callbacks.onError('Wispr Flow WebSocket unreachable.');
        callbacks.onEnd();
      };
      ws.onclose = () => {
        callbacks.onEnd();
      };
    } catch {
      callbacks.onError('Failed to connect to Wispr Flow.');
      callbacks.onEnd();
    }
  }

  stop(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }
}
