import { apiUrl } from '../api';
import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { ARABIC_LETTERS } from '../data/lettersData';
import {
  ArabicLetter,
  RecognitionEvaluation,
  RecognitionState,
} from '../models/types';

/**
 * Strips Arabic diacritics (Tashkeel), punctuation, and normalizes common orthographic variants
 * so minor spelling or child pronunciation variations do not unfairly fail the learner.
 */
export function normalizeArabicText(input: string): string {
  return input
    .trim()
    .replace(/[\u0000-\u001F]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // remove tashkeel + tatweel
    .replace(/\u06A9/g, 'ك') // Persian/Urdu Kaf -> Arabic Kaf
    .replace(/\u06CC/g, 'ي') // Persian/Urdu Ya -> Arabic Ya
    .replace(/[\u06C1\u06D5\u06BE]/g, 'ه')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[.,،؛؟!؟"'`~\-_/\\()[\]{}]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Expands normalized tokens by stripping leading "ال" (definite article)
 * and ignoring filler words like "حرف".
 */
const FILLER_TOKENS = new Set(['حرف', 'صوت', 'كلمة', 'نطق', 'اسمه', 'ال']);

const EXTRA_ASR_VARIANTS: Record<string, string[]> = {
  ا: ['اليف', 'الف', 'اه', 'ها', 'همزه'],
  ب: ['با', 'به', 'بي', 'بو'],
  ت: ['تا', 'ته', 'تي', 'تو'],
  ث: ['ثا', 'ثه', 'ثي', 'ثو'],
  ج: ['جيم', 'جي', 'جم', 'جه', 'جا'],
  ح: ['حا', 'حه', 'حي', 'حو'],
  خ: ['خا', 'خه', 'خي', 'خو'],
  د: ['دال', 'دا', 'دل', 'ده', 'دي'],
  ذ: ['ذال', 'ذا', 'ذل', 'ذه', 'ذي'],
  ر: ['را', 'ره', 'ري', 'رو'],
  ز: ['زاي', 'زين', 'زا', 'زه', 'زي'],
  س: ['سين', 'سي', 'سن', 'سه', 'سا'],
  ش: ['شين', 'شي', 'شن', 'شه', 'شا'],
  ص: ['صاد', 'صا', 'صد', 'صه', 'صي'],
  ض: ['ضاد', 'ضا', 'ضد', 'ضه', 'ضي'],
  ط: ['طا', 'طه', 'طي', 'طو'],
  ظ: ['ظا', 'ظه', 'ظي', 'ظو'],
  ع: ['عين', 'عي', 'عن', 'عه', 'عا', 'اسفور', 'اوسفور'],
  غ: ['غين', 'غي', 'غن', 'غه', 'غا'],
  ف: ['فا', 'فه', 'في', 'فو'],
  ق: ['قاف', 'قا', 'قف', 'قه', 'قي'],
  ك: ['كاف', 'كا', 'كف', 'كه', 'كي', 'كيف'],
  ل: ['لام', 'لا', 'لم', 'له', 'لي'],
  م: ['ميم', 'مي', 'مم', 'مه', 'ما'],
  ن: ['نون', 'نو', 'نن', 'نه', 'ني'],
  ه: ['ها', 'هه', 'هي', 'هو'],
  و: ['واو', 'وا', 'وو', 'وه', 'وي'],
  ي: ['يا', 'يه', 'يي', 'يو', 'ايه', 'اي'],
};

function extractCandidateTokens(cleaned: string): string[] {
  const rawTokens = cleaned.split(' ').filter(Boolean);
  const expanded: string[] = [];

  for (const token of rawTokens) {
    if (FILLER_TOKENS.has(token)) continue;
    expanded.push(token);
    if (token.startsWith('ال') && token.length > 2) {
      expanded.push(token.slice(2));
    }
  }
  return expanded;
}

function getAcceptedFormsForLetter(letter: ArabicLetter): string[] {
  const base = letter.acceptedPronunciations.map(normalizeArabicText);
  const charNorm = normalizeArabicText(letter.character);
  const nameNorm = normalizeArabicText(letter.letterName);
  const extras: string[] = [
    charNorm,
    nameNorm,
    ...(EXTRA_ASR_VARIANTS[charNorm] ?? []),
  ];

  // Common short-syllable / long-vowel variations from STT for single Arabic letters
  if (charNorm && !charNorm.endsWith('ا')) {
    extras.push(`${charNorm}ا`, `${charNorm}و`, `${charNorm}ي`, `${charNorm}ه`);
  }
  if (nameNorm.endsWith('اء')) {
    extras.push(nameNorm.slice(0, -1)); // باء -> با, تاء -> تا
    extras.push(`${nameNorm.slice(0, -2)}ه`); // باء -> به
  }
  return Array.from(new Set([...base, ...extras]));
}

/**
 * Evaluates a recognized transcript against a target ArabicLetter.
 * IMPORTANT: Speech-to-text cannot reliably judge subtle Arabic articulation points (makharij).
 * When STT produces an ambiguous or phonetically confusable letter, this engine returns
 * UNCLEAR rather than INCORRECT so the child is gently asked to repeat.
 */
export function evaluateSpokenLetter(
  target: ArabicLetter,
  rawTranscript: string,
  confidence: number = 0.85
): RecognitionEvaluation {
  const cleaned = normalizeArabicText(rawTranscript);

  if (!cleaned) {
    return {
      state: 'UNCLEAR',
      rawTranscript,
      normalizedTranscript: '',
      confidence,
      feedbackTitle: 'لم أسمع الصوت بوضوح',
      feedbackMessage: 'حاول التحدث قرب الميكروفون بصوت واضح يا بطل!',
    };
  }

  // Only treat as low-confidence unclear if confidence is explicitly very low (< 0.25)
  if (confidence > 0 && confidence < 0.25) {
    return {
      state: 'UNCLEAR',
      rawTranscript,
      normalizedTranscript: cleaned,
      confidence,
      feedbackTitle: 'الصوت غير واضح تماماً',
      feedbackMessage: 'لنعد المحاولة مرة أخرى بصوت أهدأ وأوضح.',
    };
  }

  const tokens = extractCandidateTokens(cleaned);
  const acceptedNormalized = getAcceptedFormsForLetter(target);

  // 1. Direct match against target letter name, short sound, or example word
  const isDirectMatch =
    acceptedNormalized.includes(cleaned) ||
    tokens.some((token) => acceptedNormalized.includes(token));

  if (isDirectMatch) {
    return {
      state: 'CORRECT',
      rawTranscript,
      normalizedTranscript: cleaned,
      confidence,
      feedbackTitle: 'أحسنت! ممتاز!',
      feedbackMessage: `نطقت حرف ${target.letterName} بشكل رائع!`,
    };
  }

  // 2. Check if transcript matches any confusable / phonetically close letter
  for (const confChar of target.confusableLetters) {
    const confLetter = ARABIC_LETTERS.find(
      (l) =>
        normalizeArabicText(l.character) === normalizeArabicText(confChar) ||
        l.character === confChar
    );
    if (!confLetter) continue;
    const confAccepted = getAcceptedFormsForLetter(confLetter);
    const matchedConfusable =
      confAccepted.includes(cleaned) ||
      tokens.some((t) => confAccepted.includes(t));

    if (matchedConfusable) {
      return {
        state: 'UNCLEAR',
        rawTranscript,
        normalizedTranscript: cleaned,
        confidence,
        feedbackTitle: 'نتيجة غير مؤكدة — الحرف قريب صوتياً',
        feedbackMessage: `التعرف الصوتي قد يخلط بين (${target.letterName}) و(${confLetter.letterName}). أعد نطق حرف ${target.letterName} بوضوح!`,
      };
    }
  }

  // 3. Check if transcript clearly matches a distinct different Arabic letter
  const matchedOtherLetter = ARABIC_LETTERS.find((other) => {
    if (other.id === target.id) return false;
    const otherAccepted = getAcceptedFormsForLetter(other);
    return (
      otherAccepted.includes(cleaned) ||
      tokens.some((t) => otherAccepted.includes(t))
    );
  });

  if (matchedOtherLetter) {
    return {
      state: 'INCORRECT',
      rawTranscript,
      normalizedTranscript: cleaned,
      confidence,
      feedbackTitle: 'حاول مرة أخرى يا بطل!',
      feedbackMessage: `سمعنا "${rawTranscript}"، والحرف المطلوب هو ${target.letterName} (${target.character}).`,
    };
  }

  // 4. Unrecognized background noise or partial syllable -> treat safely as UNCLEAR
  return {
    state: 'UNCLEAR',
    rawTranscript,
    normalizedTranscript: cleaned,
    confidence,
    feedbackTitle: 'لم نتأكد من الكلمة',
    feedbackMessage: `قل اسم الحرف "${target.letterName}" بوضوح وحاول مرة أخرى.`,
  };
}

/**
 * Evaluates multiple STT alternatives and prioritizes a CORRECT match if any
 * recognized alternative matches the target letter.
 */
export function evaluateTranscriptAlternatives(
  target: ArabicLetter,
  alternatives: { transcript: string; confidence: number }[]
): RecognitionEvaluation {
  const validAlts = alternatives.filter((a) => a.transcript.trim().length > 0);
  if (validAlts.length === 0) {
    return evaluateSpokenLetter(target, '', 0);
  }

  let bestNonCorrect: RecognitionEvaluation | null = null;
  for (const alt of validAlts) {
    const evalResult = evaluateSpokenLetter(
      target,
      alt.transcript,
      alt.confidence
    );
    if (evalResult.state === 'CORRECT') {
      return evalResult;
    }
    if (!bestNonCorrect) {
      bestNonCorrect = evalResult;
    }
  }

  return (
    bestNonCorrect ||
    evaluateSpokenLetter(target, validAlts[0].transcript, validAlts[0].confidence)
  );
}

export interface SpeechRecognitionCallbacks {
  onStateChange: (state: RecognitionState) => void;
  onResult: (evaluation: RecognitionEvaluation) => void;
  onError: (state: RecognitionState, message: string) => void;
  onAudioLevel?: (level: number) => void;
  onAnalyzingChange?: (analyzing: boolean) => void;
}

export interface SpeechRecognitionEngine {
  readonly providerName: string;
  isSupported(): boolean;
  isLikelyOfflineCapable(): boolean;
  startListening(
    targetLetter: ArabicLetter,
    callbacks: SpeechRecognitionCallbacks
  ): Promise<void>;
  finishListening?: () => void;
  stopListening(): void;
  release?: () => void;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function pickSupportedRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

function downsampleTo16kMono(
  chunks: Float32Array[],
  inputSampleRate: number
): Float32Array {
  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const targetRate = 16000;
  if (inputSampleRate === targetRate || inputSampleRate <= targetRate) {
    return merged;
  }

  const ratio = inputSampleRate / targetRate;
  const outputLen = Math.max(1, Math.round(totalLen / ratio));
  const result = new Float32Array(outputLen);
  for (let i = 0; i < outputLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(totalLen, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += merged[j];
      count++;
    }
    result[i] = count > 0 ? sum / count : merged[start] ?? 0;
  }
  return result;
}

function trimAndNormalizePcm(
  samples: Float32Array,
  sampleRate: number
): Float32Array {
  if (samples.length === 0) return samples;

  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }

  // Silence: leave untouched only when essentially zero signal so soft mics still get boosted
  if (peak < 0.0015) {
    return samples;
  }

  // Find active voice boundaries with 85ms margin so initial/final consonants aren't clipped
  const gate = Math.max(0.0015, peak * 0.12);
  let firstActive = 0;
  while (firstActive < samples.length && Math.abs(samples[firstActive]) < gate) {
    firstActive++;
  }
  let lastActive = samples.length - 1;
  while (lastActive > firstActive && Math.abs(samples[lastActive]) < gate) {
    lastActive--;
  }

  const marginSamples = Math.round(sampleRate * 0.085);
  const start = Math.max(0, firstActive - marginSamples);
  const end = Math.min(samples.length, lastActive + marginSamples + 1);
  const sliced = samples.subarray(start, end);

  // Linearly boost quiet child microphone recordings without distorting transients
  const gain = peak < 0.55 ? Math.min(12.0, 0.75 / peak) : 1.0;
  if (gain <= 1.02) {
    return sliced;
  }

  const boosted = new Float32Array(sliced.length);
  for (let i = 0; i < sliced.length; i++) {
    boosted[i] = Math.max(-0.98, Math.min(0.98, sliced[i] * gain));
  }
  return boosted;
}

function encodeWav16kMonoFast(
  pcmChunks: Float32Array[],
  sampleRate: number
): { size: number; base64: string } {
  const downsampled = downsampleTo16kMono(pcmChunks, sampleRate);
  const effectiveRate = sampleRate > 16000 ? 16000 : sampleRate;
  const samples = trimAndNormalizePcm(downsampled, effectiveRate);
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(off + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, effectiveRate, true);
  view.setUint32(28, effectiveRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let writeOffset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      writeOffset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    writeOffset += 2;
  }

  return {
    size: buffer.byteLength,
    base64: uint8ToBase64(new Uint8Array(buffer)),
  };
}

/**
 * Reliable 16kHz PCM WAV + Web Audio VAD + server-side Gemini Arabic recognition provider.
 * Works consistently across browsers and iframes, including single-syllable Arabic letters,
 * without storing any audio recordings.
 */
export class GeminiAudioSpeechProvider implements SpeechRecognitionEngine {
  readonly providerName = 'Microphone Capture + Gemini Speech';
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private streamSource: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private silentGain: GainNode | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private levelInterval: number | null = null;
  private safetyTimeout: number | null = null;
  private abortController: AbortController | null = null;
  private chunks: BlobPart[] = [];
  private pcmChunks: Float32Array[] = [];
  private maxObservedRms = 0;
  private recordedSampleRate = 16000;
  private discarded = false;
  private finishing = false;
  private activeCallbacks: SpeechRecognitionCallbacks | null = null;
  private activeTargetLetter: ArabicLetter | null = null;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      !!navigator.mediaDevices?.getUserMedia &&
      (typeof MediaRecorder !== 'undefined' ||
        typeof window.AudioContext !== 'undefined' ||
        typeof (window as unknown as { webkitAudioContext?: unknown })
          .webkitAudioContext !== 'undefined')
    );
  }

  isLikelyOfflineCapable(): boolean {
    return false;
  }

  private async submitAudioForRecognition(
    payload: { size: number; base64?: string; blob?: Blob },
    mimeType: string,
    targetLetter: ArabicLetter,
    callbacks: SpeechRecognitionCallbacks
  ): Promise<void> {
    if (this.discarded) return;

    if (payload.size < 1000) {
      const unclearEval: RecognitionEvaluation = {
        state: 'UNCLEAR',
        rawTranscript: '',
        normalizedTranscript: '',
        confidence: 0,
        feedbackTitle: 'لم نلتقط الصوت — حاول مجدداً',
        feedbackMessage: 'اضغط وتحدث بصوت واضح قبل الإنهاء يا بطل!',
      };
      callbacks.onStateChange('UNCLEAR');
      callbacks.onResult(unclearEval);
      return;
    }

    let fetchTimeoutId: number | null = null;
    try {
      callbacks.onAnalyzingChange?.(true);
      const audioBase64 =
        payload.base64 ??
        (payload.blob ? await blobToBase64(payload.blob) : '');

      this.abortController = new AbortController();
      fetchTimeoutId = window.setTimeout(() => {
        this.abortController?.abort();
      }, 6500);

      const res = await fetch(apiUrl('/api/recognize-letter'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
        }),
        signal: this.abortController.signal,
      });

      if (fetchTimeoutId !== null) {
        window.clearTimeout(fetchTimeoutId);
        fetchTimeoutId = null;
      }

      const data = (await res.json().catch(() => ({}))) as {
        transcript?: string;
        error?: string;
      };

      callbacks.onAnalyzingChange?.(false);
      if (this.discarded) return;

      if (!res.ok) {
        callbacks.onStateChange('ERROR');
        callbacks.onError(
          'ERROR',
          data.error || 'تعذر تحليل الصوت هذه اللحظة. حاول مرة أخرى.'
        );
        return;
      }

      const transcript = typeof data.transcript === 'string' ? data.transcript : '';
      if (!transcript.trim()) {
        const unclearEval: RecognitionEvaluation = {
          state: 'UNCLEAR',
          rawTranscript: '',
          normalizedTranscript: '',
          confidence: 0,
          feedbackTitle: 'لم نسمع الحرف بوضوح',
          feedbackMessage:
            'انطق اسم الحرف بصوت أوضح قرب الميكروفون وحاول مجدداً!',
        };
        callbacks.onStateChange('UNCLEAR');
        callbacks.onResult(unclearEval);
        return;
      }

      const evaluation = evaluateSpokenLetter(targetLetter, transcript, 0.92);
      callbacks.onStateChange(evaluation.state);
      callbacks.onResult(evaluation);
    } catch (err: unknown) {
      if (fetchTimeoutId !== null) {
        window.clearTimeout(fetchTimeoutId);
      }
      callbacks.onAnalyzingChange?.(false);
      if (this.discarded) return;

      if ((err as { name?: string })?.name === 'AbortError') {
        callbacks.onStateChange('ERROR');
        callbacks.onError(
          'ERROR',
          'استغرق التحقق وقتاً أطول من المعتاد. حاول مرة أخرى.'
        );
        return;
      }

      callbacks.onStateChange('ERROR');
      callbacks.onError(
        'ERROR',
        'حدث خطأ في الاتصال أثناء التحقق من النطق. تأكد من الإنترنت وحاول مجدداً.'
      );
    }
  }

  private hasLiveStream(): boolean {
    if (!this.mediaStream) return false;
    const tracks = this.mediaStream.getAudioTracks();
    return tracks.length > 0 && tracks.some((t) => t.readyState === 'live');
  }

  async startListening(
    targetLetter: ArabicLetter,
    callbacks: SpeechRecognitionCallbacks
  ): Promise<void> {
    this.stopListening();
    this.discarded = false;
    this.finishing = false;
    this.chunks = [];
    this.pcmChunks = [];
    this.maxObservedRms = 0;
    this.activeCallbacks = callbacks;
    this.activeTargetLetter = targetLetter;

    if (!this.isSupported()) {
      callbacks.onStateChange('ERROR');
      callbacks.onError(
        'ERROR',
        'متصفحك لا يدعم تسجيل الميكروفون حالياً.'
      );
      return;
    }

    let stream = this.hasLiveStream() ? this.mediaStream! : null;
    if (!stream) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (err: unknown) {
        const errName = (err as { name?: string })?.name || '';
        if (
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errName === 'SecurityError'
        ) {
          callbacks.onStateChange('PERMISSION_REQUIRED');
          callbacks.onError(
            'PERMISSION_REQUIRED',
            'تم رفض إذن الميكروفون. اسمح للمتصفح باستخدام الميكروفون لمتابعة النطق.'
          );
        } else if (
          errName === 'NotFoundError' ||
          errName === 'DevicesNotFoundError'
        ) {
          callbacks.onStateChange('ERROR');
          callbacks.onError(
            'ERROR',
            'لم يتم العثور على ميكروفون متصل بهذا الجهاز.'
          );
        } else {
          callbacks.onStateChange('ERROR');
          callbacks.onError(
            'ERROR',
            'تعذر الوصول إلى الميكروفون. تأكد من الإعدادات ثم حاول مرة أخرى.'
          );
        }
        return;
      }

      if (this.discarded) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      this.mediaStream = stream;
    }

    try {
      let noiseFloor = 0.004;
      let minBaselineRms = Number.POSITIVE_INFINITY;
      let speechStartedAt: number | null = null;
      let lastVoiceAt = Date.now();
      let wavCaptureReady = false;

      // Prefer crisp 16kHz PCM WAV capture via AudioContext (reuse across retries for <5ms start)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (AudioCtx) {
        try {
          let ctx =
            this.audioCtx && this.audioCtx.state !== 'closed'
              ? this.audioCtx
              : null;
          if (!ctx) {
            ctx = new AudioCtx();
            this.audioCtx = ctx;
          }
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          this.recordedSampleRate = ctx.sampleRate || 48000;

          this.streamSource = ctx.createMediaStreamSource(stream);
          this.silentGain = ctx.createGain();
          // Tiny non-zero gain keeps audio graph active across Chromium/WebKit versions while staying inaudible
          this.silentGain.gain.value = 0.00001;
          this.silentGain.connect(ctx.destination);

          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          this.analyserNode = analyser;
          this.streamSource.connect(analyser);

          // Small 1024-sample buffer (~21ms frames) for crisp PCM capture
          const processor = ctx.createScriptProcessor(1024, 1, 1);
          this.scriptProcessor = processor;
          processor.onaudioprocess = (ev) => {
            if (this.discarded || this.finishing) return;
            const input = ev.inputBuffer.getChannelData(0);
            this.pcmChunks.push(new Float32Array(input));
          };
          this.streamSource.connect(processor);
          processor.connect(this.silentGain);
          wavCaptureReady = true;

          const vadStartedAt = Date.now();
          lastVoiceAt = vadStartedAt;
          const dataArray = new Uint8Array(analyser.fftSize);
          this.levelInterval = window.setInterval(() => {
            if (this.discarded || this.finishing) return;
            analyser.getByteTimeDomainData(dataArray);
            let sumSquares = 0;
            for (let i = 0; i < dataArray.length; i++) {
              const norm = (dataArray[i] - 128) / 128;
              sumSquares += norm * norm;
            }
            const rms = Math.sqrt(sumSquares / dataArray.length);
            if (rms > this.maxObservedRms) {
              this.maxObservedRms = rms;
            }
            const visualLevel = Math.min(1, rms * 8.0);
            callbacks.onAudioLevel?.(visualLevel);

            const now = Date.now();
            const elapsed = now - vadStartedAt;

            // Calibrate on the quietest tick within first 50ms so immediate voice isn't masked
            if (elapsed <= 50) {
              if (rms < minBaselineRms) {
                minBaselineRms = rms;
                noiseFloor = Math.min(0.012, Math.max(0.002, minBaselineRms));
              }
              return;
            }

            const speechThreshold = Math.max(0.0045, noiseFloor * 1.65);
            const peakRelativeDrop = Math.max(
              noiseFloor * 1.3,
              Math.min(0.024, this.maxObservedRms * 0.22)
            );
            const silenceThreshold = Math.max(0.0035, peakRelativeDrop);

            if (rms > speechThreshold) {
              if (speechStartedAt === null) {
                speechStartedAt = now;
              }
              lastVoiceAt = now;
            } else if (
              speechStartedAt !== null &&
              rms <= silenceThreshold &&
              now - speechStartedAt >= 200 &&
              now - lastVoiceAt >= 280 &&
              elapsed >= 450
            ) {
              this.finishListening();
            } else if (speechStartedAt === null && elapsed >= 2600) {
              this.finishListening();
            }
          }, 25);
        } catch {
          wavCaptureReady = false;
        }
      }

      if (!wavCaptureReady && typeof MediaRecorder !== 'undefined') {
        const preferredMime = pickSupportedRecorderMimeType();
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);

        this.mediaRecorder = recorder;
        const recordedMime =
          (recorder.mimeType || preferredMime || 'audio/webm')
            .split(';')[0]
            ?.trim() || 'audio/webm';

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            this.chunks.push(event.data);
          }
        };

        recorder.onstop = () => {
          const blob = new Blob(this.chunks, { type: recordedMime });
          this.chunks = [];
          this.cleanupCaptureSession();
          callbacks.onAudioLevel?.(0);
          void this.submitAudioForRecognition(
            { size: blob.size, blob },
            recordedMime,
            targetLetter,
            callbacks
          );
        };

        recorder.start();
      }

      callbacks.onStateChange('LISTENING');

      // Allow up to 3.2s total listening window so children never get cut off mid-letter
      this.safetyTimeout = window.setTimeout(() => {
        this.finishListening();
      }, 3200);
    } catch {
      this.release();
      callbacks.onStateChange('ERROR');
      callbacks.onError(
        'ERROR',
        'حدث خطأ غير متوقع عند تشغيل الميكروفون.'
      );
    }
  }

  finishListening(): void {
    if (this.finishing || this.discarded) return;
    this.finishing = true;
    this.clearTimersOnly();

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
      return;
    }

    // Finalize direct PCM WAV capture with zero-delay synchronous base64
    const capturedChunks = [...this.pcmChunks];
    const sampleRate = this.recordedSampleRate;
    const targetLetter = this.activeTargetLetter;
    const callbacks = this.activeCallbacks;
    this.cleanupCaptureSession();
    callbacks?.onAudioLevel?.(0);

    if (targetLetter && callbacks) {
      const encoded = encodeWav16kMonoFast(capturedChunks, sampleRate);
      void this.submitAudioForRecognition(
        { size: encoded.size, base64: encoded.base64 },
        'audio/wav',
        targetLetter,
        callbacks
      );
    }
  }

  stopListening(): void {
    this.discarded = true;
    this.finishing = false;
    this.activeCallbacks?.onAnalyzingChange?.(false);
    this.activeCallbacks?.onAudioLevel?.(0);
    this.activeCallbacks = null;
    this.activeTargetLetter = null;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
    this.cleanupCaptureSession();
    this.chunks = [];
  }

  release(): void {
    this.stopListening();
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    if (this.streamSource) {
      try {
        this.streamSource.disconnect();
      } catch {
        // ignore
      }
      this.streamSource = null;
    }
    if (this.silentGain) {
      try {
        this.silentGain.disconnect();
      } catch {
        // ignore
      }
      this.silentGain = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  private clearTimersOnly(): void {
    if (this.levelInterval !== null) {
      window.clearInterval(this.levelInterval);
      this.levelInterval = null;
    }
    if (this.safetyTimeout !== null) {
      window.clearTimeout(this.safetyTimeout);
      this.safetyTimeout = null;
    }
  }

  private cleanupCaptureSession(): void {
    this.clearTimersOnly();
    if (this.scriptProcessor) {
      try {
        this.scriptProcessor.disconnect();
      } catch {
        // ignore
      }
      this.scriptProcessor = null;
    }
    if (this.analyserNode) {
      try {
        this.analyserNode.disconnect();
      } catch {
        // ignore
      }
      this.analyserNode = null;
    }
    if (this.streamSource) {
      try {
        this.streamSource.disconnect();
      } catch {
        // ignore
      }
      this.streamSource = null;
    }
    if (this.silentGain) {
      try {
        this.silentGain.disconnect();
      } catch {
        // ignore
      }
      this.silentGain = null;
    }
    this.mediaRecorder = null;
    this.pcmChunks = [];
  }
}

export class WebSpeechRecognitionProvider implements SpeechRecognitionEngine {
  readonly providerName = 'Web Speech API (ar-SA)';
  private activeRecognition: BrowserSpeechRecognition | null = null;
  private safetyTimeout: number | null = null;
  private resolvedResult = false;
  private latestAlternatives: { transcript: string; confidence: number }[] = [];

  isSupported(): boolean {
    return getSpeechConstructor() !== null;
  }

  isLikelyOfflineCapable(): boolean {
    return typeof navigator !== 'undefined' ? navigator.onLine : false;
  }

  async startListening(
    targetLetter: ArabicLetter,
    callbacks: SpeechRecognitionCallbacks
  ): Promise<void> {
    this.stopListening();
    this.resolvedResult = false;
    this.latestAlternatives = [];

    const SpeechCtor = getSpeechConstructor();
    if (!SpeechCtor) {
      callbacks.onError(
        'ERROR',
        'متصفحك الحالي لا يدعم التعرف الصوتي عبر الميكروفون.'
      );
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'ar-SA';
      recognition.interimResults = true;
      recognition.maxAlternatives = 5;
      recognition.continuous = false;

      recognition.onstart = () => {
        callbacks.onStateChange('LISTENING');
      };

      recognition.onresult = (event) => {
        if (this.resolvedResult) return;

        const collected: { transcript: string; confidence: number }[] = [];
        let hasFinal = false;

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) hasFinal = true;
          for (let j = 0; j < res.length; j++) {
            const alt = res[j];
            if (alt?.transcript) {
              collected.push({
                transcript: alt.transcript,
                confidence: alt.confidence ?? 0.85,
              });
            }
          }
        }

        if (collected.length > 0) {
          this.latestAlternatives = collected;
        }

        const evalNow = evaluateTranscriptAlternatives(
          targetLetter,
          this.latestAlternatives
        );

        if (evalNow.state === 'CORRECT' || hasFinal) {
          this.resolvedResult = true;
          this.clearTimeout();
          try {
            recognition.stop();
          } catch {
            // ignore
          }
          callbacks.onStateChange(evalNow.state);
          callbacks.onResult(evalNow);
        }
      };

      recognition.onerror = (event) => {
        if (this.resolvedResult) return;

        if (
          this.latestAlternatives.length > 0 &&
          (event.error === 'no-speech' || event.error === 'aborted')
        ) {
          this.resolvedResult = true;
          this.clearTimeout();
          const evalCaptured = evaluateTranscriptAlternatives(
            targetLetter,
            this.latestAlternatives
          );
          callbacks.onStateChange(evalCaptured.state);
          callbacks.onResult(evalCaptured);
          return;
        }

        this.resolvedResult = true;
        this.clearTimeout();

        if (
          event.error === 'not-allowed' ||
          event.error === 'service-not-allowed'
        ) {
          callbacks.onStateChange('PERMISSION_REQUIRED');
          callbacks.onError(
            'PERMISSION_REQUIRED',
            'تم رفض إذن الميكروفون. اسمح للمتصفح باستخدام الميكروفون لمتابعة النطق.'
          );
        } else if (
          event.error === 'no-speech' ||
          event.error === 'audio-capture'
        ) {
          const unclearEval: RecognitionEvaluation = {
            state: 'UNCLEAR',
            rawTranscript: '',
            normalizedTranscript: '',
            confidence: 0,
            feedbackTitle: 'لم نسمع صوتاً',
            feedbackMessage:
              'اضغط على زر التأكد وانطق اسم الحرف بصوت واضح يا بطل!',
          };
          callbacks.onStateChange('UNCLEAR');
          callbacks.onResult(unclearEval);
        } else if (event.error === 'network') {
          callbacks.onStateChange('ERROR');
          callbacks.onError(
            'ERROR',
            'خدمة التعرف الصوتي في هذا المتصفح تحتاج إلى اتصال بالإنترنت.'
          );
        } else {
          callbacks.onStateChange('ERROR');
          callbacks.onError(
            'ERROR',
            'تعذر تشغيل التعرف الصوتي هذه اللحظة. حاول مرة أخرى بعد قليل.'
          );
        }
      };

      recognition.onend = () => {
        this.clearTimeout();
        if (!this.resolvedResult) {
          this.resolvedResult = true;
          if (this.latestAlternatives.length > 0) {
            const evalCaptured = evaluateTranscriptAlternatives(
              targetLetter,
              this.latestAlternatives
            );
            callbacks.onStateChange(evalCaptured.state);
            callbacks.onResult(evalCaptured);
          } else {
            const unclearEval: RecognitionEvaluation = {
              state: 'UNCLEAR',
              rawTranscript: '',
              normalizedTranscript: '',
              confidence: 0,
              feedbackTitle: 'لم نلتقط الصوت — حاول مجدداً',
              feedbackMessage:
                'تحدث مباشرة بعد الضغط على الزر بصوت واضح يا بطل!',
            };
            callbacks.onStateChange('UNCLEAR');
            callbacks.onResult(unclearEval);
          }
        }
        this.activeRecognition = null;
      };

      this.activeRecognition = recognition;
      recognition.start();

      this.safetyTimeout = window.setTimeout(() => {
        if (this.activeRecognition && !this.resolvedResult) {
          try {
            this.activeRecognition.stop();
          } catch {
            // ignore
          }
        }
      }, 6500);
    } catch {
      callbacks.onStateChange('ERROR');
      callbacks.onError(
        'ERROR',
        'حدث خطأ غير متوقع عند تشغيل الميكروفون.'
      );
    }
  }

  finishListening(): void {
    if (this.activeRecognition && !this.resolvedResult) {
      try {
        this.activeRecognition.stop();
      } catch {
        // ignore
      }
    }
  }

  stopListening(): void {
    this.clearTimeout();
    if (this.activeRecognition) {
      try {
        this.activeRecognition.abort();
      } catch {
        // ignore
      }
      this.activeRecognition = null;
    }
  }

  private clearTimeout(): void {
    if (this.safetyTimeout !== null) {
      window.clearTimeout(this.safetyTimeout);
      this.safetyTimeout = null;
    }
  }
}


/** Native Android speech recognition. It requests RECORD_AUDIO through Android
 * runtime permissions and avoids WebView getUserMedia permission inconsistencies. */
class CapacitorNativeSpeechProvider implements SpeechRecognitionEngine {
  readonly providerName = 'Android Native Arabic Speech';
  private listening = false;

  isSupported(): boolean {
    return Capacitor.isNativePlatform();
  }

  isLikelyOfflineCapable(): boolean {
    return false;
  }

  async startListening(
    targetLetter: ArabicLetter,
    callbacks: SpeechRecognitionCallbacks
  ): Promise<void> {
    this.stopListening();
    if (!Capacitor.isNativePlatform()) return;

    try {
      const permission = await SpeechRecognition.checkPermissions();
      if (permission.speechRecognition !== 'granted') {
        const requested = await SpeechRecognition.requestPermissions();
        if (requested.speechRecognition !== 'granted') {
          callbacks.onStateChange('PERMISSION_REQUIRED');
          callbacks.onError(
            'PERMISSION_REQUIRED',
            'يرجى السماح للتطبيق باستخدام الميكروفون من نافذة أندرويد.'
          );
          return;
        }
      }

      const availability = await SpeechRecognition.available();
      if (!availability.available) {
        callbacks.onStateChange('ERROR');
        callbacks.onError(
          'ERROR',
          'خدمة التعرف على الكلام غير متاحة على هذا الجهاز حالياً.'
        );
        return;
      }

      this.listening = true;
      callbacks.onStateChange('LISTENING');
      const result = await SpeechRecognition.start({
        language: 'ar-SA',
        maxResults: 5,
        partialResults: false,
        popup: true,
        prompt: 'انطق اسم الحرف الظاهر على الشاشة',
      });
      this.listening = false;

      const alternatives = (result.matches ?? [])
        .filter((transcript): transcript is string => typeof transcript === 'string' && transcript.trim().length > 0)
        .map((transcript) => ({ transcript, confidence: 0.9 }));
      const evaluation = evaluateTranscriptAlternatives(targetLetter, alternatives);
      callbacks.onStateChange(evaluation.state);
      callbacks.onResult(evaluation);
    } catch (error) {
      this.listening = false;
      const message = error instanceof Error ? error.message : '';
      callbacks.onStateChange('ERROR');
      callbacks.onError(
        'ERROR',
        message || 'تعذر تشغيل التعرف الصوتي. تحقق من صلاحية الميكروفون وخدمة التعرف على الكلام.'
      );
    }
  }

  finishListening(): void {
    if (this.listening) void SpeechRecognition.stop().catch(() => undefined);
  }

  stopListening(): void {
    if (this.listening) void SpeechRecognition.stop().catch(() => undefined);
    this.listening = false;
  }
}

export class HybridSpeechRecognitionProvider implements SpeechRecognitionEngine {
  readonly providerName = 'Hybrid Arabic Speech Engine';
  private nativeProvider = new CapacitorNativeSpeechProvider();
  private geminiProvider = new GeminiAudioSpeechProvider();
  private webProvider = new WebSpeechRecognitionProvider();
  private activeProvider: SpeechRecognitionEngine | null = null;

  isSupported(): boolean {
    return this.nativeProvider.isSupported() || this.geminiProvider.isSupported() || this.webProvider.isSupported();
  }

  isLikelyOfflineCapable(): boolean {
    return typeof navigator !== 'undefined' ? navigator.onLine : false;
  }

  async startListening(
    targetLetter: ArabicLetter,
    callbacks: SpeechRecognitionCallbacks
  ): Promise<void> {
    this.stopListening();
    // On Android, use the native recognizer so Android itself handles runtime mic permission.
    if (this.nativeProvider.isSupported()) {
      this.activeProvider = this.nativeProvider;
      await this.nativeProvider.startListening(targetLetter, callbacks);
      return;
    }
    // In browsers, use microphone capture + server-side Gemini recognition.
    if (this.geminiProvider.isSupported()) {
      this.activeProvider = this.geminiProvider;
      await this.geminiProvider.startListening(targetLetter, callbacks);
      return;
    }

    this.activeProvider = this.webProvider;
    await this.webProvider.startListening(targetLetter, callbacks);
  }

  finishListening(): void {
    this.activeProvider?.finishListening?.();
  }

  stopListening(): void {
    this.nativeProvider.stopListening();
    this.geminiProvider.stopListening();
    this.webProvider.stopListening();
    this.activeProvider = null;
  }

  release(): void {
    this.nativeProvider.stopListening();
    this.geminiProvider.release();
    this.webProvider.stopListening();
    this.activeProvider = null;
  }
}

export const speechRecognitionEngine: SpeechRecognitionEngine =
  new HybridSpeechRecognitionProvider();
