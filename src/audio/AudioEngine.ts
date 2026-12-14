import { ARABIC_LETTERS, getLetterTashkeelForms } from '../data/lettersData';
import { AppSettings, ArabicLetter } from '../models/types';
import { apiUrl, isApiConfigured } from '../api';

class AudioEngine {
  private audioCtx: AudioContext | null = null;
  private speakTimer: number | null = null;
  private playGeneration = 0;
  private decodedCache = new Map<string, AudioBuffer>();
  private offlineManifest: Record<string, string> | null = null;
  private offlineManifestPromise: Promise<Record<string, string>> | null = null;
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

  private async getOfflineManifest(): Promise<Record<string, string>> {
    if (this.offlineManifest) return this.offlineManifest;
    if (!this.offlineManifestPromise) {
      this.offlineManifestPromise = fetch('/audio/offline/manifest.json')
        .then((response) => {
          if (!response.ok) throw new Error('Offline speech pack is not installed');
          return response.json() as Promise<Record<string, string>>;
        })
        .then((manifest) => {
          this.offlineManifest = manifest;
          return manifest;
        })
        .catch(() => ({}));
    }
    return this.offlineManifestPromise;
  }

  private async resolveOfflinePath(text: string): Promise<string | null> {
    const manifest = await this.getOfflineManifest();
    const key = text.normalize('NFC').replace(/\s+/g, ' ').trim();
    return manifest[key] ?? null;
  }

  private async playOfflineSequence(paths: string[], settings: AppSettings, onDone?: () => void): Promise<void> {
    const validPaths = paths.filter(Boolean);
    if (!settings.soundEnabled || validPaths.length === 0) {
      onDone?.();
      return;
    }
    this.stopAllSpeech();
    const generation = this.playGeneration;
    let index = 0;
    const advance = () => {
      if (generation !== this.playGeneration) return;
      if (index >= validPaths.length) {
        this.setSpeaking(false);
        onDone?.();
        return;
      }
      this.playUrlUnified(validPaths[index++], settings, advance);
    };
    advance();
  }

  private async speakOfflineText(text: string, settings: AppSettings, onDone?: () => void): Promise<void> {
    const exactPath = await this.resolveOfflinePath(text);
    if (exactPath) {
      await this.playOfflineSequence([exactPath], settings, onDone);
      return;
    }

    const fragments = text.match(/\\d+|[^\\d]+/g) ?? [];
    const paths: string[] = [];
    for (const fragment of fragments) {
      const cleaned = fragment.replace(/[،,؛:؟!.]/g, ' ').replace(/\\s+/g, ' ').trim();
      if (!cleaned) continue;
      const path = await this.resolveOfflinePath(cleaned);
      if (!path) {
        paths.length = 0;
        break;
      }
      paths.push(path);
    }
    if (paths.length > 1) {
      await this.playOfflineSequence(paths, settings, onDone);
      return;
    }
    const fallbackPath = await this.resolveOfflinePath('استمع جيداً');
    if (fallbackPath) {
      await this.playOfflineSequence([fallbackPath], settings, onDone);
      return;
    }
    this.stopAllSpeech();
    onDone?.();
  }

  /** Build the server-side natural Arabic Kore voice URL. Browser HTTP caching
   * reuses the same generated WAV for repeated phrases when the server cache allows it. */
  private getNaturalTtsUrl(text: string): string {
    return apiUrl('/api/tts?text=' + encodeURIComponent(text.trim()));
  }

  private async speakNaturalArabic(text: string, settings: AppSettings, onDone?: () => void): Promise<void> {
    const cleaned = text.replace(/\\s+/g, ' ').trim().slice(0, 1200);
    if (!cleaned || !settings.soundEnabled) {
      onDone?.();
      return;
    }

    // Android's local Capacitor origin cannot reach a relative /api URL.
    // Use the bundled speech pack whenever no backend origin was configured.
    if (!isApiConfigured) {
      await this.speakOfflineText(cleaned, settings, onDone);
      return;
    }

    this.stopAllSpeech();
    const generation = this.playGeneration;
    try {
      const response = await fetch(this.getNaturalTtsUrl(cleaned), {
        method: 'GET',
        headers: { Accept: 'audio/wav' },
      });
      if (!response.ok) throw new Error('Arabic voice service returned ' + response.status);
      const audioBlob = await response.blob();
      if (audioBlob.size < 44 || generation !== this.playGeneration) {
        if (generation === this.playGeneration) throw new Error('Empty Arabic voice response');
        return;
      }
      const objectUrl = URL.createObjectURL(audioBlob);
      this.playUrlUnified(objectUrl, settings, () => {
        URL.revokeObjectURL(objectUrl);
        onDone?.();
      });
    } catch {
      if (generation !== this.playGeneration) return;
      await this.speakOfflineText(cleaned, settings, onDone);
    }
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

    const fetchUrl = background
      ? `${canonicalUrl}${canonicalUrl.includes('?') ? '&' : '?'}bg=1`
      : canonicalUrl;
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
    void this.resolveOfflinePath(text).then((path) => {
      if (path && !this.decodedCache.has(path)) void this.fetchAndDecodeWav(path, true);
    });
  }

  /**
   * Gently warms the child's personalized praise & retry phrases one-by-one
   * in the background when entering a game or learning activity.
   */
  prefetchEncouragement(childName?: string): void {
    const name = (childName || 'بطل').trim() || 'بطل';
    if (this.prefetchedNames.has(name)) return;
    this.prefetchedNames.add(name);
    this.prefetchArabic('أحسنت يا بطل');
    this.prefetchArabic('حاول مرة أخرى');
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

    const playBuffer = async (audioBuf: AudioBuffer) => {
      if (generation !== this.playGeneration || !ctx) return;
      try {
        if (ctx.state !== 'running') await ctx.resume();
      } catch {
        if (generation === this.playGeneration) playWithHtmlAudioFallback();
        return;
      }
      if (generation !== this.playGeneration || ctx.state !== 'running') {
        if (generation === this.playGeneration) playWithHtmlAudioFallback();
        return;
      }
      this.stopCurrentOutputNodes();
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
      void playBuffer(cached);
      return;
    }

    const playWithHtmlAudioFallback = () => {
      if (generation !== this.playGeneration || typeof Audio === 'undefined') {
        this.setSpeaking(false);
        onDone?.();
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
        this.setSpeaking(false);
        onDone?.();
      };
      void el.play().catch(() => {
        if (generation !== this.playGeneration) return;
        this.activeElement = null;
        this.setSpeaking(false);
        onDone?.();
      });
    };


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
        void playBuffer(audioBuf);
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
    this.speakNaturalArabic(text, settings, onDone);
  }

  speakTashkeelSyllable(
    speakText: string,
    settings: AppSettings,
    onDone?: () => void
  ): void {
    this.speakNaturalArabic(speakText, settings, onDone);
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
      this.playUrlUnified(this.getNaturalTtsUrl(texts[idx]), settings, () => {
        if (generation !== this.playGeneration) return;
        this.speakTimer = window.setTimeout(() => advance(idx + 1), 140);
      });
    };
    advance(0);
  }

  speakLetterAndWord(letter: ArabicLetter, settings: AppSettings): void {
    this.playArabicSequence([letter.letterName, letter.exampleWord], settings);
  }

  speakPraiseAndLetterWord(
    letter: ArabicLetter,
    settings: AppSettings,
    onDone?: () => void
  ): void {
    const name = settings.childName?.trim() || 'بطل';
    this.playArabicSequence(['أحسنت يا ' + name, letter.letterName, letter.exampleWord], settings, (idx) => {
      if (idx === -1) onDone?.();
    });
  }

  speakChildPraise(settings: AppSettings, extraText?: string, onDone?: () => void): void {
    const name = settings.childName?.trim() || 'بطل';
    this.speakNaturalArabic(extraText ? extraText.replace('يا بطل', 'يا ' + name) : 'أحسنت يا ' + name, settings, onDone);
  }

  speakChildRetry(settings: AppSettings, extraText?: string, onDone?: () => void): void {
    const name = settings.childName?.trim() || 'بطل';
    this.speakNaturalArabic(extraText || 'حاول مرة أخرى يا ' + name, settings, onDone);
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

  private playFeedbackClip(path: string, settings: AppSettings): void {
    if (!settings.soundEnabled || typeof Audio === 'undefined') return;
    this.stopAllSpeech();
    const generation = this.playGeneration;
    const clip = new Audio(path);
    this.activeElement = clip;
    clip.volume = Math.min(1, Math.max(0, settings.volume));
    clip.onended = () => {
      if (generation !== this.playGeneration) return;
      this.activeElement = null;
      this.setSpeaking(false);
    };
    clip.onerror = () => {
      if (generation !== this.playGeneration) return;
      this.activeElement = null;
      this.setSpeaking(false);
    };
    this.setSpeaking(true);
    void clip.play().catch(() => {
      if (generation !== this.playGeneration) return;
      this.activeElement = null;
      this.setSpeaking(false);
    });
  }

  playSuccessChime(settings: AppSettings): void {
    this.playFeedbackClip('/audio/feedback/correct_1.mp3', settings);
  }

  playGentleRetryTone(settings: AppSettings): void {
    this.playFeedbackClip('/audio/feedback/retry_1.mp3', settings);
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
