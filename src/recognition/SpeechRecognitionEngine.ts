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

/**
 * Offline microphone activity check.
 * It confirms that the microphone captured a voice-like signal locally; it does
 * not pretend to recognize the spoken letter. A parent/teacher confirms the
 * pronunciation on-device, without sending audio to Google or any server.
 */
class OfflineMicrophonePracticeProvider implements SpeechRecognitionEngine {
  readonly providerName = 'Offline microphone practice';
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private intervalId: number | null = null;
  private timeoutId: number | null = null;
  private callbacks: SpeechRecognitionCallbacks | null = null;
  private maxLevel = 0;
  private stopped = false;

  isSupported(): boolean {
    return typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices?.getUserMedia &&
      typeof window !== 'undefined' &&
      !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
  }

  isLikelyOfflineCapable(): boolean {
    return true;
  }

  async startListening(
    _targetLetter: ArabicLetter,
    callbacks: SpeechRecognitionCallbacks
  ): Promise<void> {
    this.stopListening();
    this.stopped = false;
    this.maxLevel = 0;
    this.callbacks = callbacks;

    if (!this.isSupported()) {
      callbacks.onStateChange('ERROR');
      callbacks.onError('ERROR', 'الميكروفون غير مدعوم على هذا الجهاز.');
      return;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const Ctx = window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) throw new Error('AudioContext unavailable');
      this.context = new Ctx();
      if (this.context.state !== 'running') await this.context.resume();

      const source = this.context.createMediaStreamSource(this.stream);
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 1024;
      source.connect(this.analyser);
      const samples = new Uint8Array(this.analyser.fftSize);
      callbacks.onStateChange('LISTENING');

      this.intervalId = window.setInterval(() => {
        if (this.stopped || !this.analyser) return;
        this.analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (let i = 0; i < samples.length; i++) {
          const value = (samples[i] - 128) / 128;
          sum += value * value;
        }
        const rms = Math.sqrt(sum / samples.length);
        this.maxLevel = Math.max(this.maxLevel, rms);
        callbacks.onAudioLevel?.(Math.min(1, rms * 8));
      }, 60);

      this.timeoutId = window.setTimeout(() => this.finishListening(), 3500);
    } catch {
      this.releaseCapture();
      callbacks.onStateChange('ERROR');
      callbacks.onError('ERROR', 'تعذر تشغيل الميكروفون. تحقق من الإذن ثم أعد المحاولة.');
    }
  }

  finishListening(): void {
    if (this.stopped) return;
    this.stopped = true;
    const callbacks = this.callbacks;
    const heardVoice = this.maxLevel >= 0.012;
    this.releaseCapture();
    if (!callbacks) return;

    callbacks.onAudioLevel?.(0);
    callbacks.onAnalyzingChange?.(false);
    callbacks.onStateChange('UNCLEAR');
    callbacks.onResult({
      state: 'UNCLEAR',
      rawTranscript: heardVoice ? 'LOCAL_AUDIO_CAPTURE' : '',
      normalizedTranscript: '',
      confidence: heardVoice ? 0.5 : 0,
      feedbackTitle: heardVoice ? 'تم التقاط صوتك دون إنترنت' : 'لم نلتقط صوتاً واضحاً',
      feedbackMessage: heardVoice
        ? 'استمع إلى النطق الصحيح، ثم اطلب من ولي أمرك تأكيد المحاولة. لا نرسل صوتك إلى أي خدمة.'
        : 'قرّب صوتك من الميكروفون وحاول مرة أخرى.',
    });
  }

  stopListening(): void {
    this.stopped = true;
    this.releaseCapture();
  }

  release(): void {
    this.stopListening();
  }

  private releaseCapture(): void {
    if (this.intervalId !== null) window.clearInterval(this.intervalId);
    if (this.timeoutId !== null) window.clearTimeout(this.timeoutId);
    this.intervalId = null;
    this.timeoutId = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.context && this.context.state !== 'closed') void this.context.close();
    this.context = null;
    this.analyser = null;
  }
}

export const speechRecognitionEngine: SpeechRecognitionEngine =
  new OfflineMicrophonePracticeProvider();
