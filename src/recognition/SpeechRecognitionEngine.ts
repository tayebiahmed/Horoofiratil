import { Capacitor } from '@capacitor/core';
import { isApiConfigured, apiUrl } from '../api';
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
  startListening(targetLetter: ArabicLetter, callbacks: SpeechRecognitionCallbacks): Promise<void>;
  finishListening?: () => void;
  stopListening(): void;
  release?: () => void;
}

/** Records a short sample on-device and sends it to the app's protected server
 * recognition endpoint. Raw microphone audio is not saved by the app. */
class ServerSpeechRecognitionProvider implements SpeechRecognitionEngine {
  readonly providerName = 'Gemini Arabic speech recognition';
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private callbacks: SpeechRecognitionCallbacks | null = null;
  private target: ArabicLetter | null = null;
  private stopped = false;
  private timer: number | null = null;

  isSupported(): boolean {
    return typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined';
  }

  isLikelyOfflineCapable(): boolean { return false; }

  async startListening(targetLetter: ArabicLetter, callbacks: SpeechRecognitionCallbacks): Promise<void> {
    this.stopListening();
    this.stopped = false;
    this.callbacks = callbacks;
    this.target = targetLetter;
    this.chunks = [];
    if (Capacitor.isNativePlatform() && !isApiConfigured) {
      callbacks.onStateChange('ERROR');
      callbacks.onError('ERROR', 'نسخة التطبيق لا تحتوي على عنوان خادم الصوت. يجب ضبط VITE_API_BASE_URL ثم إعادة بناء APK.');
      return;
    }

    if (!this.isSupported()) {
      callbacks.onStateChange('ERROR');
      callbacks.onError('ERROR', 'التسجيل الصوتي غير مدعوم في هذا الجهاز أو إصدار التطبيق.');
      return;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((type) => MediaRecorder.isTypeSupported(type));
      this.recorder = mimeType
        ? new MediaRecorder(this.stream, { mimeType })
        : new MediaRecorder(this.stream);
      this.recorder.ondataavailable = (event) => {
        if (event.data.size > 0) this.chunks.push(event.data);
      };
      this.recorder.onerror = () => {
        callbacks.onStateChange('ERROR');
        callbacks.onError('ERROR', 'حدث خطأ أثناء تسجيل الصوت. تحقق من إذن الميكروفون ثم أعد المحاولة.');
        this.releaseCapture();
      };
      this.recorder.onstop = () => { void this.submitRecording(); };
      this.recorder.start(250);
      callbacks.onStateChange('LISTENING');
      this.timer = window.setTimeout(() => this.finishListening(), 3500);
    } catch (error) {
      this.releaseCapture();
      callbacks.onStateChange('ERROR');
      const message = error instanceof Error && error.name === 'NotAllowedError'
        ? 'لم تسمح للتطبيق باستعمال الميكروفون. فعّل إذن الميكروفون من إعدادات Android.'
        : 'تعذر فتح الميكروفون. أغلق التطبيقات التي تستعمله ثم أعد المحاولة.';
      callbacks.onError('ERROR', message);
    }
  }

  finishListening(): void {
    if (this.stopped || !this.recorder || this.recorder.state === 'inactive') return;
    this.stopped = true;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.callbacks?.onAnalyzingChange?.(true);
    try { this.recorder.stop(); } catch {
      this.releaseCapture();
      this.callbacks?.onError('ERROR', 'تعذر إنهاء التسجيل الصوتي.');
    }
  }

  stopListening(): void {
    this.stopped = true;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.onstop = null;
      try { this.recorder.stop(); } catch { /* already stopped */ }
    }
    this.releaseCapture();
  }

  release(): void { this.stopListening(); }

  private async submitRecording(): Promise<void> {
    const callbacks = this.callbacks;
    const target = this.target;
    const blob = new Blob(this.chunks, { type: this.recorder?.mimeType || 'audio/webm' });
    this.releaseCapture();
    if (!callbacks || !target || blob.size < 1200) {
      callbacks?.onAnalyzingChange?.(false);
      callbacks?.onStateChange('UNCLEAR');
      callbacks?.onResult(evaluateSpokenLetter(target || ARABIC_LETTERS[0], '', 0));
      return;
    }

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const comma = dataUrl.indexOf(',');
          if (comma < 0) reject(new Error('تعذر قراءة التسجيل'));
          else resolve(dataUrl.slice(comma + 1));
        };
        reader.onerror = () => reject(new Error('تعذر قراءة التسجيل'));
        reader.readAsDataURL(blob);
      });
      const response = await fetch(apiUrl('/api/recognize-letter'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }),
      });
      const payload = await response.json().catch(() => ({})) as { transcript?: string; error?: string };
      if (!response.ok) throw new Error(payload.error || 'تعذر الاتصال بخدمة التعرف الصوتي.');
      const transcript = (payload.transcript || '').trim();
      callbacks.onAnalyzingChange?.(false);
      callbacks.onResult(evaluateSpokenLetter(target, transcript, transcript ? 0.85 : 0));
    } catch (error) {
      callbacks.onAnalyzingChange?.(false);
      callbacks.onStateChange('ERROR');
      callbacks.onError('ERROR', error instanceof Error
        ? error.message
        : 'تعذر الاتصال بخدمة الصوت. تحقق من الإنترنت وإعداد عنوان الخادم ثم أعد المحاولة.');
    }
  }

  private releaseCapture(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
  }
}

export const speechRecognitionEngine: SpeechRecognitionEngine = new ServerSpeechRecognitionProvider();
