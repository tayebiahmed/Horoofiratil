import { ARABIC_LETTERS } from '../data/lettersData';
import { AppSettings, ArabicLetter } from '../models/types';
import { apiUrl } from '../api';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

/**
 * Full Tashkeel-vocalized Arabic strings for crystal-clear unified TTS pronunciation
 * across every letter, word, game instruction, and child encouragement.
 */
const VOCALIZED_TTS_MAP: Record<string, string> = {
  ألف: 'أَلِفْ',
  أسد: 'أَسَدْ',
  باء: 'بَاءْ',
  بطة: 'بَطَّةٌ',
  تاء: 'تَاءْ',
  تفاحة: 'تُفَّاحَةٌ',
  ثاء: 'ثَاءْ',
  ثعلب: 'ثَعْلَبْ',
  جيم: 'جِيمْ',
  جمل: 'جَمَلْ',
  حاء: 'حَاءْ',
  حصان: 'حِصَانْ',
  خاء: 'خَاءْ',
  خروف: 'خَرُوفْ',
  دال: 'دَالْ',
  دب: 'دُبٌّ',
  ذال: 'ذَالْ',
  ذرة: 'ذُرَةٌ',
  راء: 'رَاءْ',
  رمان: 'رُمَّانْ',
  زاي: 'زَايْ',
  زرافة: 'زَرَافَةٌ',
  سين: 'سِينْ',
  سمكة: 'سَمَكَةٌ',
  شين: 'شِينْ',
  شمس: 'شَمْسْ',
  صاد: 'صَادْ',
  صاروخ: 'صَارُوخْ',
  ضاد: 'ضَادْ',
  ضفدع: 'ضِفْدَعْ',
  طاء: 'طَاءْ',
  طائرة: 'طَائِرَةٌ',
  ظاء: 'ظَاءْ',
  ظرف: 'ظَرْفْ',
  عين: 'عَيْنْ',
  عصفور: 'عُصْفُورْ',
  غين: 'غَيْنْ',
  غزال: 'غَزَالْ',
  فاء: 'فَاءْ',
  فراشة: 'فَرَاشَةٌ',
  قاف: 'قَافْ',
  قمر: 'قَمَرْ',
  كاف: 'كَافْ',
  كتاب: 'كِتَابْ',
  لام: 'لَامْ',
  ليمون: 'لَيْمُونْ',
  ميم: 'مِيمْ',
  موز: 'مَوْزْ',
  نون: 'نُونْ',
  نخلة: 'نَخْلَةٌ',
  هاء: 'هَاءْ',
  هلال: 'هِلَالْ',
  واو: 'وَاوْ',
  وردة: 'وَرْدَةٌ',
  ياء: 'يَاءْ',
  يد: 'يَدْ',
};

const PHRASE_TASHKEEL_REPLACEMENTS: [string, string][] = [
  ['استمع واختر حرف', 'اسْتَمِعْ، وَاخْتَرْ حَرْفَ'],
  ['اختر الصورة المناسبة لحرف', 'اخْتَرِ الصُّورَةَ الْمُنَاسِبَةَ لِحَرْفِ'],
  ['أين شكل حرف', 'أَيْنَ شَكْلُ حَرْفِ'],
  ['اختر المقطع الصوتي', 'اخْتَرِ الْمَقْطَعَ الصَّوْتِيَّ'],
  ['أين حرف', 'أَيْنَ حَرْفُ'],
  ['اختر حرف', 'اخْتَرْ حَرْفَ'],
  ['كوّن كلمة', 'كَوِّنْ كَلِمَةَ'],
  ['أول الكلمة', 'فِي أَوَّلِ الْكَلِمَةِ'],
  ['وسط الكلمة', 'فِي وَسَطِ الْكَلِمَةِ'],
  ['آخر الكلمة', 'فِي آخِرِ الْكَلِمَةِ'],
  ['أحسنت يا', 'أَحْسَنْتَ يَا'],
  ['رائع يا', 'رَائِعٌ يَا'],
  ['ممتاز يا', 'مُمْتَازٌ يَا'],
  ['واصل يا', 'وَاصِلْ يَا'],
  ['اقتربت يا', 'اقْتَرَبْتَ يَا'],
  ['لا بأس يا', 'لَا بَأْسَ يَا'],
  ['حاول مرة أخرى يا', 'حَاوِلْ مَرَّةً أُخْرَى يَا'],
  ['أهلاً بك يا', 'أَهْلاً بِكَ يَا'],
  ['أهلاً يا', 'أَهْلاً يَا'],
  ['إجابة صحيحة', 'إِجَابَةٌ صَحِيحَةٌ'],
  ['أنت بطل', 'أَنْتَ بَطَلٌ'],
  ['أنت ذكي', 'أَنْتَ ذَكِيٌّ'],
  ['عمل متقن', 'عَمَلٌ مُتْقَنٌ'],
  ['واصل التحدي', 'وَاصِلِ التَّحَدِّي'],
  ['حاول مجدداً', 'حَاوِلْ مُجَدَّداً'],
  ['فكر وحاول مرة ثانية', 'فَكِّرْ، وَحَاوِلْ مَرَّةً ثَانِيَةً'],
  ['انطق الحرف بصوت واضح', 'انْطِقِ الْحَرْفَ بِصَوْتٍ وَاضِحٍ'],
  ['أعد نطق الحرف بوضوح', 'أَعِدْ نُطْقَ الْحَرْفِ بِوُضُوحٍ'],
  ['أعد يا', 'أَعِدْ يَا'],
  ['القصة السابقة', 'الْقِصَّةُ السَّابِقَةُ'],
  ['القصة التالية', 'الْقِصَّةُ التَّالِيَةُ'],
  ['قصة حرف', 'قِصَّةُ حَرْفِ'],
  ['حرف', 'حَرْفُ'],
  ['ممتاز', 'مُمْتَازٌ'],
];

const COMPOSITE_PREFIX_MATCHERS = [
  'استمع واختر حرف ',
  'اختر الصورة المناسبة لحرف ',
  'أين شكل حرف ',
  'اختر المقطع الصوتي ',
  'اختر حرف ',
  'كوّن كلمة ',
  'حرف ',
] as const;

const ISOLATED_CHAR_TO_VOCALIZED = new Map<string, string>();
for (const letter of ARABIC_LETTERS) {
  const vocalizedName =
    VOCALIZED_TTS_MAP[letter.letterName] ?? letter.letterName;
  ISOLATED_CHAR_TO_VOCALIZED.set(letter.character, vocalizedName);
  if (letter.forms.isolated) {
    ISOLATED_CHAR_TO_VOCALIZED.set(letter.forms.isolated, vocalizedName);
  }
}

export function enhanceArabicPronunciation(text: string): string {
  const trimmed = text.trim();
  const isolatedName = ISOLATED_CHAR_TO_VOCALIZED.get(trimmed);
  if (isolatedName) {
    return isolatedName;
  }

  let enhanced = trimmed;
  for (const [plainPhrase, vocalizedPhrase] of PHRASE_TASHKEEL_REPLACEMENTS) {
    if (enhanced.includes(plainPhrase)) {
      enhanced = enhanced.split(plainPhrase).join(vocalizedPhrase);
    }
  }
  for (const [plain, vocalized] of Object.entries(VOCALIZED_TTS_MAP)) {
    const regex = new RegExp(
      `(^|\\s|،|,)${plain}(?=\\s|،|,|!|\\.|؟|$)`,
      'g'
    );
    enhanced = enhanced.replace(regex, `$1${vocalized}`);
  }
  return enhanced;
}

/**
 * Breaks recurring game prompts into reusable vocalized parts so the server
 * stitches cached atomic clips in the exact same Kore human voice.
 */
function buildUnifiedTtsUrl(rawText: string): string {
  const trimmed = rawText.trim();

  const commaParts = trimmed
    .split(/[،,]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (
    commaParts.length === 2 &&
    VOCALIZED_TTS_MAP[commaParts[0]] &&
    VOCALIZED_TTS_MAP[commaParts[1]]
  ) {
    return apiUrl(`/api/tts?parts=${encodeURIComponent(
      JSON.stringify([
        VOCALIZED_TTS_MAP[commaParts[0]],
        VOCALIZED_TTS_MAP[commaParts[1]],
      ])
    )}`);
  }

  for (const prefix of COMPOSITE_PREFIX_MATCHERS) {
    if (trimmed.startsWith(prefix)) {
      const remainder = trimmed.slice(prefix.length).trim();
      const posSuffixMatch = remainder.match(
        /^(.*)\s+(في\s+(?:أول|وسط|آخر)\s+الكلمة)$/
      );
      if (posSuffixMatch) {
        const letterTarget = enhanceArabicPronunciation(posSuffixMatch[1]);
        const posPhrase = enhanceArabicPronunciation(posSuffixMatch[2]);
        return apiUrl(`/api/tts?parts=${encodeURIComponent(
          JSON.stringify([
            enhanceArabicPronunciation(prefix.trim()),
            letterTarget,
            posPhrase,
          ])
        )}`);
      }
      if (remainder) {
        return apiUrl(`/api/tts?parts=${encodeURIComponent(
          JSON.stringify([
            enhanceArabicPronunciation(prefix.trim()),
            enhanceArabicPronunciation(remainder),
          ])
        )}`);
      }
    }
  }

  const vocalized = enhanceArabicPronunciation(trimmed);
  return apiUrl(`/api/tts?text=${encodeURIComponent(vocalized)}`);
}

function getPraisePhrasesForName(name: string): string[] {
  return [
    `أحسنت يا ${name}! ممتاز!`,
    `واصل يا ${name}، أنت بطل!`,
    `رائع يا ${name}! إجابة صحيحة!`,
  ];
}

function getRetryPhrasesForName(name: string): string[] {
  return [`أَعِدْ يَا ${name}!`];
}

function extractSpeechTextFromUrl(url: string): string {
  try {
    const parsed = new URL(url, window.location.href);
    const rawParts = parsed.searchParams.get('parts');
    if (rawParts) {
      const parts = JSON.parse(rawParts) as unknown;
      if (Array.isArray(parts)) {
        return parts.filter((part): part is string => typeof part === 'string').join('، ');
      }
    }
    return parsed.searchParams.get('text') ?? '';
  } catch {
    return '';
  }
}

class AudioEngine {
  private audioCtx: AudioContext | null = null;
  private speakTimer: number | null = null;
  private playGeneration = 0;
  private decodedCache = new Map<string, AudioBuffer>();
  private inFlightDecodes = new Map<string, Promise<AudioBuffer | null>>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeElement: HTMLAudioElement | null = null;
  private activeToneNodes = new Set<OscillatorNode>();
  private speakingListeners = new Set<(speaking: boolean) => void>();
  private speakingActive = false;
  private prefetchedNames = new Set<string>();
  private lastPraiseIdx = -1;
  private lastRetryIdx = -1;

  private setSpeaking(next: boolean): void {
    if (this.speakingActive === next) return;
    this.speakingActive = next;
    for (const listener of this.speakingListeners) {
      try {
        listener(next);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  subscribeSpeaking(listener: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(listener);
    listener(this.speakingActive);
    return () => {
      this.speakingListeners.delete(listener);
    };
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  private stopCurrentOutputNodes(): void {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore
      }
      this.activeSource = null;
    }
    if (this.activeElement) {
      try {
        this.activeElement.onended = null;
        this.activeElement.onerror = null;
        this.activeElement.pause();
        this.activeElement.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeElement = null;
    }
  }

  stopAllSpeech(): void {
    this.playGeneration += 1;
    if (this.speakTimer !== null) {
      window.clearTimeout(this.speakTimer);
      this.speakTimer = null;
    }
    this.stopCurrentOutputNodes();
    // Stop Android's native TTS too; Web Audio cleanup alone cannot stop it.
    if (Capacitor.isNativePlatform()) {
      void TextToSpeech.stop().catch(() => undefined);
    }
    for (const osc of this.activeToneNodes) {
      try {
        osc.onended = null;
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore
      }
    }
    this.activeToneNodes.clear();
    this.setSpeaking(false);
  }

  private computePlaybackRate(speechSpeed: number): number {
    if (Math.abs(speechSpeed - 0.88) <= 0.05) {
      return 1.0;
    }
    const scaled = speechSpeed / 0.88;
    return Math.min(1.2, Math.max(0.85, Number(scaled.toFixed(2))));
  }

  private fetchAndDecodeWav(
    canonicalUrl: string,
    background: boolean = false
  ): Promise<AudioBuffer | null> {
    const cached = this.decodedCache.get(canonicalUrl);
    if (cached) return Promise.resolve(cached);

    const existing = this.inFlightDecodes.get(canonicalUrl);
    if (existing) return existing;

    const ctx = this.getContext();
    if (!ctx) return Promise.resolve(null);

    const fetchUrl = background ? `${canonicalUrl}&bg=1` : canonicalUrl;
    const promise = fetch(fetchUrl)
      .then(async (res) => {
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
        if (this.decodedCache.size >= 160) {
          const oldestKey = this.decodedCache.keys().next().value;
          if (oldestKey) this.decodedCache.delete(oldestKey);
        }
        this.decodedCache.set(canonicalUrl, audioBuf);
        return audioBuf;
      })
      .catch(() => null)
      .finally(() => {
        this.inFlightDecodes.delete(canonicalUrl);
      });

    this.inFlightDecodes.set(canonicalUrl, promise);
    return promise;
  }

  /**
   * Silently pre-warms a vocalized Arabic phrase into memory & server cache
   * so interactive taps and encouragement play with zero delay.
   */
  prefetchArabic(text: string): void {
    if (typeof window === 'undefined') return;
    // Android uses the installed native Arabic voice; never prefetch the legacy server voice.
    if (Capacitor.isNativePlatform()) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    const url = buildUnifiedTtsUrl(trimmed);
    if (this.decodedCache.has(url)) return;
    void this.fetchAndDecodeWav(url, true);
  }

  /**
   * Gently warms the child's personalized praise & retry phrases one-by-one
   * in the background when entering a game or learning activity.
   */
  prefetchEncouragement(childName?: string): void {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return;
    const name = (childName || 'محمد').trim() || 'محمد';
    if (this.prefetchedNames.has(name)) return;
    this.prefetchedNames.add(name);

    const phrases = [
      ...getRetryPhrasesForName(name),
      ...getPraisePhrasesForName(name),
      'استمع واختر حرف',
      'اختر الصورة المناسبة لحرف',
      'اختر حرف',
    ];

    void (async () => {
      for (const phrase of phrases) {
        const url = buildUnifiedTtsUrl(phrase);
        if (!this.decodedCache.has(url)) {
          await this.fetchAndDecodeWav(url, true);
          await new Promise((r) => window.setTimeout(r, 90));
        }
      }
    })();
  }

  private playUrlUnified(
    url: string,
    settings: AppSettings,
    onDone?: () => void
  ): void {
    if (typeof window === 'undefined') {
      onDone?.();
      return;
    }

    const generation = this.playGeneration;
    this.setSpeaking(true);

    const ctx = this.getContext();

    const playBuffer = (audioBuf: AudioBuffer) => {
      if (generation !== this.playGeneration || !ctx) return;
      this.stopCurrentOutputNodes();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const gain = ctx.createGain();
      gain.gain.value = Math.min(1, Math.max(0.1, settings.volume));

      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.playbackRate.value = this.computePlaybackRate(settings.speechSpeed);
      src.connect(gain);
      gain.connect(ctx.destination);

      this.activeSource = src;
      src.onended = () => {
        if (generation !== this.playGeneration) return;
        this.activeSource = null;
        this.setSpeaking(false);
        onDone?.();
      };
      src.start(0);
    };

    const cached = this.decodedCache.get(url);
    if (cached && ctx) {
      playBuffer(cached);
      return;
    }

    const playWithHtmlAudioFallback = () => {
      const speakLocally = () => {
        if (generation !== this.playGeneration) return;
        const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
        if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
          this.setSpeaking(false);
          onDone?.();
          return;
        }
        try {
          synth.cancel();
          const localText = extractSpeechTextFromUrl(url);
          if (!localText.trim()) {
            this.setSpeaking(false);
            onDone?.();
            return;
          }
          const utterance = new SpeechSynthesisUtterance(localText);
          utterance.lang = 'ar-SA';
          utterance.rate = this.computePlaybackRate(settings.speechSpeed);
          utterance.volume = Math.min(1, Math.max(0, settings.volume));
          utterance.onend = () => {
            if (generation !== this.playGeneration) return;
            this.setSpeaking(false);
            onDone?.();
          };
          utterance.onerror = () => {
            if (generation !== this.playGeneration) return;
            this.setSpeaking(false);
            onDone?.();
          };
          synth.speak(utterance);
        } catch {
          this.setSpeaking(false);
          onDone?.();
        }
      };

      if (generation !== this.playGeneration || typeof Audio === 'undefined') {
        speakLocally();
        return;
      }
      const el = new Audio(url);
      this.activeElement = el;
      el.volume = Math.min(1, Math.max(0, settings.volume));
      el.playbackRate = this.computePlaybackRate(settings.speechSpeed);
      el.onended = () => {
        if (generation !== this.playGeneration) return;
        this.activeElement = null;
        this.setSpeaking(false);
        onDone?.();
      };
      el.onerror = () => {
        if (generation !== this.playGeneration) return;
        this.activeElement = null;
        speakLocally();
      };
      void el.play().catch(() => {
        if (generation !== this.playGeneration) return;
        this.activeElement = null;
        speakLocally();
      });
    };

    // Native Android/iOS TTS is the primary offline-capable speech path.
    // It does not depend on the remote /api/tts endpoint or WebView audio context.
    if (Capacitor.isNativePlatform()) {
      const localText = extractSpeechTextFromUrl(url);
      if (localText.trim()) {
        void (async () => {
          try {
            // Serialize native speech: finish the previous utterance before starting this one.
            await TextToSpeech.stop().catch(() => undefined);
            if (generation !== this.playGeneration) return;
            const language = await TextToSpeech.isLanguageSupported({ lang: 'ar-SA' });
            if (!language.supported) {
              // Ask Android to install the missing speech resources instead of failing silently.
              await TextToSpeech.openInstall().catch(() => undefined);
              const retryLanguage = await TextToSpeech.isLanguageSupported({ lang: 'ar-SA' });
              if (!retryLanguage.supported) {
                throw new Error('Arabic speech data is not installed on this device.');
              }
            }
            await TextToSpeech.speak({
              text: localText,
              lang: 'ar-SA',
              rate: this.computePlaybackRate(settings.speechSpeed),
              pitch: 1.08,
              volume: Math.min(1, Math.max(0, settings.volume)),
            });
            if (generation !== this.playGeneration) return;
            this.setSpeaking(false);
            onDone?.();
          } catch {
            // Do not fall back to the legacy remote/robot voice on Android.
            // Keep the single updated native voice path; report unavailable speech cleanly.
            if (generation !== this.playGeneration) return;
            this.setSpeaking(false);
            onDone?.();
          }
        })();
        return;
      }
    }

    if (!ctx) {
      playWithHtmlAudioFallback();
      return;
    }

    this.fetchAndDecodeWav(url, false)
      .then((audioBuf) => {
        if (generation !== this.playGeneration) return;
        if (!audioBuf) {
          playWithHtmlAudioFallback();
          return;
        }
        playBuffer(audioBuf);
      })
      .catch(() => {
        if (generation !== this.playGeneration) return;
        this.setSpeaking(false);
        onDone?.();
      });
  }

  speakArabic(
    text: string,
    settings: AppSettings,
    onDone?: () => void
  ): void {
    if (!settings.soundEnabled) {
      onDone?.();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) {
      onDone?.();
      return;
    }

    this.stopAllSpeech();
    const ttsUrl = buildUnifiedTtsUrl(trimmed);
    this.playUrlUnified(ttsUrl, settings, onDone);
  }

  speakTashkeelSyllable(
    speakText: string,
    settings: AppSettings,
    onDone?: () => void
  ): void {
    if (!settings.soundEnabled) {
      onDone?.();
      return;
    }
    const trimmed = speakText.trim();
    if (!trimmed) {
      onDone?.();
      return;
    }

    this.stopAllSpeech();
    const ttsUrl = apiUrl(`/api/tts?text=${encodeURIComponent(trimmed)}`);
    this.playUrlUnified(ttsUrl, settings, onDone);
  }

  playArabicSequence(
    texts: string[],
    settings: AppSettings,
    onStep?: (index: number) => void
  ): void {
    if (!settings.soundEnabled || texts.length === 0) {
      onStep?.(-1);
      return;
    }
    this.stopAllSpeech();
    const generation = this.playGeneration;

    const advance = (idx: number) => {
      if (generation !== this.playGeneration) return;
      if (idx >= texts.length) {
        this.setSpeaking(false);
        onStep?.(-1);
        return;
      }

      onStep?.(idx);
      if (idx + 1 < texts.length) {
        this.prefetchArabic(texts[idx + 1]);
      }
      const url = buildUnifiedTtsUrl(texts[idx]);
      this.playUrlUnified(url, settings, () => {
        if (generation !== this.playGeneration) return;
        this.speakTimer = window.setTimeout(() => advance(idx + 1), 160);
      });
    };

    advance(0);
  }

  speakLetterAndWord(letter: ArabicLetter, settings: AppSettings): void {
    if (!settings.soundEnabled) return;
    this.stopAllSpeech();
    const parts = [
      VOCALIZED_TTS_MAP[letter.letterName] ?? letter.letterName,
      VOCALIZED_TTS_MAP[letter.exampleWord] ?? letter.exampleWord,
    ];
    const url = apiUrl(`/api/tts?parts=${encodeURIComponent(JSON.stringify(parts))}`);
    this.playUrlUnified(url, settings);
  }

  speakPraiseAndLetterWord(
    letter: ArabicLetter,
    settings: AppSettings,
    onDone?: () => void
  ): void {
    if (!settings.soundEnabled) {
      onDone?.();
      return;
    }
    this.stopAllSpeech();
    const name = settings.childName || 'محمد';
    const parts = [
      enhanceArabicPronunciation(`أحسنت يا ${name}!`),
      VOCALIZED_TTS_MAP[letter.letterName] ?? letter.letterName,
      VOCALIZED_TTS_MAP[letter.exampleWord] ?? letter.exampleWord,
    ];
    const url = apiUrl(`/api/tts?parts=${encodeURIComponent(JSON.stringify(parts))}`);
    this.playUrlUnified(url, settings, onDone);
  }

  speakChildPraise(
    settings: AppSettings,
    extraText?: string,
    onDone?: () => void
  ): void {
    if (!settings.soundEnabled) {
      onDone?.();
      return;
    }
    const name = settings.childName || 'محمد';
    this.prefetchEncouragement(name);

    const phrases = getPraisePhrasesForName(name);

    if (extraText) {
      this.stopAllSpeech();
      const splitExtra = extraText
        .split(/[،,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => enhanceArabicPronunciation(s));
      const parts = [
        enhanceArabicPronunciation(phrases[0]),
        ...splitExtra,
      ];
      const url = apiUrl(`/api/tts?parts=${encodeURIComponent(JSON.stringify(parts))}`);
      this.playUrlUnified(url, settings, onDone);
      return;
    }

    // Prefer already-decoded praise variations for instant 0ms encouragement
    const cachedIndices = phrases
      .map((p, idx) => ({ idx, url: buildUnifiedTtsUrl(p) }))
      .filter((item) => this.decodedCache.has(item.url));

    let chosenIdx = 0;
    if (cachedIndices.length > 0) {
      const candidates =
        cachedIndices.length > 1
          ? cachedIndices.filter((c) => c.idx !== this.lastPraiseIdx)
          : cachedIndices;
      chosenIdx =
        candidates[Math.floor(Math.random() * candidates.length)].idx;
    } else {
      chosenIdx = (this.lastPraiseIdx + 1) % phrases.length;
    }
    this.lastPraiseIdx = chosenIdx;
    this.speakArabic(phrases[chosenIdx], settings, onDone);
  }

  speakChildRetry(
    settings: AppSettings,
    extraText?: string,
    onDone?: () => void
  ): void {
    if (!settings.soundEnabled) {
      onDone?.();
      return;
    }
    const name = settings.childName || 'محمد';
    this.prefetchEncouragement(name);

    const phrases = getRetryPhrasesForName(name);

    if (extraText) {
      this.stopAllSpeech();
      const parts = [
        enhanceArabicPronunciation(phrases[0]),
        enhanceArabicPronunciation(extraText),
      ];
      const url = apiUrl(`/api/tts?parts=${encodeURIComponent(JSON.stringify(parts))}`);
      this.playUrlUnified(url, settings, onDone);
      return;
    }

    const cachedIndices = phrases
      .map((p, idx) => ({ idx, url: buildUnifiedTtsUrl(p) }))
      .filter((item) => this.decodedCache.has(item.url));

    let chosenIdx = 0;
    if (cachedIndices.length > 0) {
      const candidates =
        cachedIndices.length > 1
          ? cachedIndices.filter((c) => c.idx !== this.lastRetryIdx)
          : cachedIndices;
      chosenIdx =
        candidates[Math.floor(Math.random() * candidates.length)].idx;
    } else {
      chosenIdx = (this.lastRetryIdx + 1) % phrases.length;
    }
    this.lastRetryIdx = chosenIdx;
    this.speakArabic(phrases[chosenIdx], settings, onDone);
  }

  /**
   * Warm acoustic marimba-like note synthesis through a gentle low-pass filter
   * so interactive feedback feels musical and organic rather than electronic.
   */
  private playOrganicNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, freq * 3.2), startTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, startTime);
    masterGain.gain.linearRampToValueAtTime(
      Math.max(0.005, peakGain),
      startTime + 0.012
    );
    masterGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const fundamental = ctx.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(freq, startTime);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.22, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.01, startTime + duration * 0.45);

    fundamental.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.activeToneNodes.add(fundamental);
    this.activeToneNodes.add(overtone);
    fundamental.onended = () => {
      this.activeToneNodes.delete(fundamental);
    };
    overtone.onended = () => {
      this.activeToneNodes.delete(overtone);
    };

    fundamental.start(startTime);
    overtone.start(startTime);
    fundamental.stop(startTime + duration + 0.02);
    overtone.stop(startTime + duration + 0.02);
  }

  playSuccessChime(settings: AppSettings): void {
    if (!settings.soundEnabled) return;
    if (typeof Audio !== 'undefined') {
      const clip = new Audio('/audio/feedback/correct_1.mp3');
      clip.volume = Math.min(1, Math.max(0, settings.volume));
      void clip.play().catch(() => undefined);
      return;
    }
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const vol = Math.min(1, Math.max(0.1, settings.volume));
    notes.forEach((freq, idx) => {
      this.playOrganicNote(ctx, freq, now + idx * 0.065, 0.3, 0.14 * vol);
    });
  }

  playGentleRetryTone(settings: AppSettings): void {
    if (!settings.soundEnabled) return;
    if (typeof Audio !== 'undefined') {
      const clip = new Audio('/audio/feedback/retry_1.mp3');
      clip.volume = Math.min(1, Math.max(0, settings.volume));
      void clip.play().catch(() => undefined);
      return;
    }
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = Math.min(1, Math.max(0.1, settings.volume));
    this.playOrganicNote(ctx, 329.63, now, 0.15, 0.09 * vol);
    this.playOrganicNote(ctx, 261.63, now + 0.09, 0.2, 0.08 * vol);
  }

  playTapSound(settings: AppSettings): void {
    if (!settings.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = Math.min(1, Math.max(0.1, settings.volume));
    this.playOrganicNote(ctx, 698.46, now, 0.08, 0.05 * vol);
  }
}

export const audioEngine = new AudioEngine();
