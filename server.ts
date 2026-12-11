import 'dotenv/config';
import express, { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_AUDIO_BASE64_LENGTH = 3_000_000;

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
  'audio/flac',
]);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function normalizeAudioMimeType(rawMime: unknown): string | null {
  if (typeof rawMime !== 'string') return null;
  const baseMime = rawMime.split(';')[0]?.trim().toLowerCase();
  if (!baseMime || !ALLOWED_AUDIO_MIME_TYPES.has(baseMime)) {
    return null;
  }
  return baseMime === 'audio/x-wav' ? 'audio/wav' : baseMime;
}

function cleanArabicTranscript(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[\[\(].*[\]\)]$/.test(trimmed)) return '';
  if (/^\d+:\d+/.test(trimmed)) return '';
  if (!/[\u0600-\u06FF]/.test(trimmed)) return '';
  return trimmed
    .replace(/[^\u0600-\u06FF\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const RECOGNITION_PROMPT =
  'استمع للصوت العربي بعناية واكتب الكلمة العربية أو اسم الحرف العربي المنطوق (مثل ألف، باء، قاف، كاف، طاء، عين) بالعربية فقط بدون تشكيل أو إنجليزية. إذا لم يوجد كلام اكتب SILENT.';

function getErrStatus(err: unknown): number {
  const errObj = err as { status?: number; code?: number; name?: string };
  if (
    typeof errObj?.status === 'number' &&
    errObj.status >= 400 &&
    errObj.status <= 599
  ) {
    return errObj.status;
  }
  if (
    typeof errObj?.code === 'number' &&
    errObj.code >= 400 &&
    errObj.code <= 599
  ) {
    return errObj.code;
  }
  if (
    errObj?.name === 'TimeoutError' ||
    errObj?.name === 'AbortError' ||
    errObj?.code === 20 ||
    errObj?.code === 23
  ) {
    return 504;
  }
  return 500;
}

function getErrMessage(err: unknown): string {
  const errObj = err as { message?: string };
  return typeof errObj?.message === 'string' ? errObj.message : '';
}

function isNonRetryableGeminiError(status: number, msg: string): boolean {
  return (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 429 ||
    /PERMISSION_DENIED|API_KEY_INVALID|RESOURCE_EXHAUSTED|NOT_FOUND/i.test(msg)
  );
}

function parsePlainRecognitionText(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed || /\b(SILENT|NONE)\b/i.test(trimmed)) return '';
  return cleanArabicTranscript(trimmed);
}

function isSilentWavBuffer(base64Data: string, mimeType: string): boolean {
  if (mimeType !== 'audio/wav') return false;
  try {
    const buf = Buffer.from(base64Data, 'base64');
    if (buf.length <= 44) return true;
    let sumSq = 0;
    let count = 0;
    for (let i = 44; i + 1 < buf.length; i += 2) {
      const sample = buf.readInt16LE(i) / 32768;
      sumSq += sample * sample;
      count++;
    }
    if (count === 0) return true;
    const rms = Math.sqrt(sumSq / count);
    return rms < 0.001;
  } catch {
    return false;
  }
}

function parseSampleRateFromMime(mimeType?: string): number {
  if (!mimeType) return 24000;
  const match = /rate=(\d+)/i.exec(mimeType);
  const parsed = match ? Number(match[1]) : 24000;
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 48000
    ? parsed
    : 24000;
}

function trimPcmSilence(pcm: Buffer, sampleRate: number = 24000): Buffer {
  const totalSamples = Math.floor(pcm.length / 2);
  if (totalSamples < sampleRate * 0.1) return pcm;

  const threshold = 240; // ~-42 dBFS digital silence floor
  let firstActive = 0;
  let lastActive = totalSamples - 1;

  while (firstActive < totalSamples) {
    if (Math.abs(pcm.readInt16LE(firstActive * 2)) >= threshold) break;
    firstActive += 1;
  }
  if (firstActive >= totalSamples) return pcm;

  while (lastActive > firstActive) {
    if (Math.abs(pcm.readInt16LE(lastActive * 2)) >= threshold) break;
    lastActive -= 1;
  }

  const leadSamples = Math.round(sampleRate * 0.015);
  const tailSamples = Math.round(sampleRate * 0.035);
  const startSample = Math.max(0, firstActive - leadSamples);
  const endSample = Math.min(totalSamples, lastActive + tailSamples);
  return pcm.subarray(startSample * 2, endSample * 2);
}

function wrapPcmAsWav(pcm: Buffer, sampleRate: number = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // ByteRate (sampleRate * 1 * 2)
  header.writeUInt16LE(2, 32); // BlockAlign
  header.writeUInt16LE(16, 34); // BitsPerSample
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function ensureWavBuffer(rawBuf: Buffer, mimeType?: string): Buffer {
  if (rawBuf.length >= 44 && rawBuf.toString('ascii', 0, 4) === 'RIFF') {
    return rawBuf;
  }
  const sampleRate = parseSampleRateFromMime(mimeType);
  return wrapPcmAsWav(trimPcmSilence(rawBuf, sampleRate), sampleRate);
}

/**
 * Extracts raw 16-bit mono PCM audio and sample rate from a Gemini RIFF WAV file.
 */
function extractWavPcm(wav: Buffer): { pcm: Buffer; sampleRate: number } | null {
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF') {
    return { pcm: trimPcmSilence(wav, 24000), sampleRate: 24000 };
  }
  const sampleRate = wav.readUInt32LE(24) || 24000;
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      const start = offset + 8;
      const end = Math.min(wav.length, start + chunkSize);
      return { pcm: trimPcmSilence(wav.subarray(start, end), sampleRate), sampleRate };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return { pcm: trimPcmSilence(wav.subarray(44), sampleRate), sampleRate };
}

/**
 * Seamlessly stitches multiple Gemini WAV clips (all from the same Kore voice)
 * into a single canonical RIFF/WAVE buffer with clean short natural pauses.
 */
function stitchWavBuffers(wavBuffers: Buffer[], pauseMs: number = 45): Buffer | null {
  if (wavBuffers.length === 0) return null;
  if (wavBuffers.length === 1) {
    const extracted = extractWavPcm(wavBuffers[0]);
    if (!extracted) return ensureWavBuffer(wavBuffers[0]);
    return wrapPcmAsWav(extracted.pcm, extracted.sampleRate);
  }

  const pcmChunks: Buffer[] = [];
  let sampleRate = 24000;

  for (let i = 0; i < wavBuffers.length; i++) {
    const extracted = extractWavPcm(wavBuffers[i]);
    if (!extracted || extracted.pcm.length === 0) continue;
    if (pcmChunks.length === 0) {
      sampleRate = extracted.sampleRate;
    } else if (pauseMs > 0) {
      const pauseSamples = Math.round((sampleRate * pauseMs) / 1000);
      pcmChunks.push(Buffer.alloc(pauseSamples * 2));
    }
    pcmChunks.push(extracted.pcm);
  }

  if (pcmChunks.length === 0) return null;
  return wrapPcmAsWav(Buffer.concat(pcmChunks), sampleRate);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Allow the native Capacitor WebView and explicitly configured web origins.
  const allowedOrigins = new Set([
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
    ...(process.env.ALLOWED_APP_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  ]);
  app.use((req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.post('/api/recognize-letter', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error:
          'خدمة التعرف الصوتي غير مفعّلة حالياً. يرجى التأكد من إعداد مفتاح Gemini في Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
    };

    if (
      typeof body?.audioBase64 !== 'string' ||
      body.audioBase64.trim().length === 0 ||
      body.audioBase64.length > MAX_AUDIO_BASE64_LENGTH
    ) {
      res.status(400).json({
        error: 'بيانات الصوت غير صالحة أو طويلة جداً. حاول التسجيل مرة أخرى.',
      });
      return;
    }

    const normalizedMime = normalizeAudioMimeType(body.mimeType) ?? 'audio/wav';
    const rawBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
    if (!/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
      res.status(400).json({
        error: 'صيغة الصوت المرسلة غير صالحة.',
      });
      return;
    }

    if (isSilentWavBuffer(rawBase64, normalizedMime)) {
      res.json({
        transcript: '',
        provider: 'silence-guard',
      });
      return;
    }

    const audioPart = {
      inlineData: {
        mimeType: normalizedMime,
        data: rawBase64,
      },
    };

    const callRecognize = (
      model: string,
      thinkingLevel: ThinkingLevel,
      maxOutputTokens: number,
      signal: AbortSignal
    ) =>
      ai.models.generateContent({
        model,
        contents: {
          parts: [audioPart, { text: RECOGNITION_PROMPT }],
        },
        config: {
          maxOutputTokens,
          thinkingConfig: { thinkingLevel },
          abortSignal: signal,
        },
      });

    let lastErr: unknown = null;
    try {
      const c1 = new AbortController();
      const c2 = new AbortController();
      const t1 = setTimeout(() => c1.abort(), 3200);
      const t2 = setTimeout(() => c2.abort(), 4400);
      let hedgeTimer: NodeJS.Timeout | null = null;
      let backupStarted = false;
      let resolveBackup!: (v: Awaited<ReturnType<typeof callRecognize>>) => void;
      let rejectBackup!: (e: unknown) => void;
      const p2 = new Promise<Awaited<ReturnType<typeof callRecognize>>>(
        (resolve, reject) => {
          resolveBackup = resolve;
          rejectBackup = reject;
        }
      );

      const startBackup = () => {
        if (backupStarted) return;
        backupStarted = true;
        if (hedgeTimer) {
          clearTimeout(hedgeTimer);
          hedgeTimer = null;
        }
        callRecognize(
          'gemini-3.5-flash-lite',
          ThinkingLevel.MINIMAL,
          16,
          c2.signal
        ).then(resolveBackup, rejectBackup);
      };

      try {
        const p1 = callRecognize(
          'gemini-3.5-flash-lite',
          ThinkingLevel.MINIMAL,
          16,
          c1.signal
        ).catch((err) => {
          const st = getErrStatus(err);
          const msg = getErrMessage(err);
          if (!isNonRetryableGeminiError(st, msg)) {
            startBackup();
          }
          throw err;
        });

        hedgeTimer = setTimeout(startBackup, 900);

        const response = await Promise.any([p1, p2]);
        if (hedgeTimer) clearTimeout(hedgeTimer);
        clearTimeout(t1);
        clearTimeout(t2);
        c1.abort();
        c2.abort();

        const transcript = parsePlainRecognitionText(response.text ?? '');
        res.json({
          transcript,
          provider: 'gemini-3.5-flash-lite',
        });
        return;
      } catch (aggErr: unknown) {
        if (hedgeTimer) clearTimeout(hedgeTimer);
        clearTimeout(t1);
        clearTimeout(t2);
        c1.abort();
        c2.abort();

        const firstInner =
          aggErr instanceof AggregateError && aggErr.errors.length > 0
            ? aggErr.errors[0]
            : aggErr;
        lastErr = firstInner;
        const stepStatus = getErrStatus(firstInner);
        const stepMsg = getErrMessage(firstInner);
        if (isNonRetryableGeminiError(stepStatus, stepMsg)) {
          throw firstInner;
        }
      }

      // Quick fallback only if primary hedged calls failed transiently
      const c3 = new AbortController();
      const t3 = setTimeout(() => c3.abort(), 3000);
      try {
        const fallbackResp = await callRecognize(
          'gemini-4-hydrogen',
          ThinkingLevel.LOW,
          64,
          c3.signal
        );
        clearTimeout(t3);
        const transcript = parsePlainRecognitionText(fallbackResp.text ?? '');
        res.json({
          transcript,
          provider: 'gemini-4-hydrogen',
        });
        return;
      } catch (fallbackErr: unknown) {
        clearTimeout(t3);
        throw fallbackErr ?? lastErr;
      }
    } catch (err: unknown) {
      const msg = getErrMessage(err);
      const status = getErrStatus(err);

      if (
        status === 403 ||
        status === 400 ||
        /PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)
      ) {
        console.error('[api/recognize-letter] Gemini auth/request error:', status);
        res.status(status === 403 ? 403 : 400).json({
          error:
            'تعذر التحقق من مفتاح الخدمة الصوتية. يرجى مراجعة المفتاح في Settings > Secrets.',
        });
        return;
      }

      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
        console.warn('[api/recognize-letter] Gemini rate limited (429)');
        res.status(429).json({
          error:
            'تم تجاوز حد الطلبات الصوتية حالياً. انتظر لحظة ثم حاول مجدداً.',
        });
        return;
      }

      if (status === 503 || status === 504 || /UNAVAILABLE|high demand|Timeout|Abort/i.test(msg)) {
        console.warn('[api/recognize-letter] Gemini temporary timeout/busy:', status);
        res.setHeader('Retry-After', '1');
        res.status(status === 504 ? 504 : 503).json({
          error: 'استغرق التحقق وقتاً أطول من المعتاد. حاول مرة أخرى.',
          retryable: true,
        });
        return;
      }

      console.error('[api/recognize-letter] Gemini error status:', status, msg);
      res.status(502).json({
        error: 'حدث خطأ مؤقت أثناء تحليل الصوت. حاول مرة أخرى.',
      });
    }
  });

  // Child-safe math tutor. The Gemini API key remains server-side only.
  app.post('/api/math-tutor', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'المعلّم الذكي غير مفعّل حالياً.' });
      return;
    }

    const body = req.body as { question?: unknown; level?: unknown; context?: unknown };
    const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 500) : '';
    const level = typeof body?.level === 'string' ? body.level.slice(0, 40) : 'مبتدئ';
    const context = typeof body?.context === 'string' ? body.context.slice(0, 240) : '';
    if (!question) {
      res.status(400).json({ error: 'اكتب سؤالاً قصيراً أولاً.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [{ text: `مستوى الطفل: ${level}. سياق الدرس: ${context}. سؤال الطفل: ${question}` }],
          },
        ],
        config: {
          systemInstruction:
            'أنت معلّم رياضيات لطيف وآمن للأطفال في المرحلة الابتدائية. أجب بالعربية البسيطة المناسبة لطفل صغير. اشرح خطوة واحدة في كل مرة، واستعمل أمثلة من الخشيبات أو الأشياء اليومية. لا تعطِ الجواب فقط؛ اطرح سؤالاً صغيراً أو تلميحاً يساعد الطفل على التفكير. اجعل الإجابة قصيرة (بحد أقصى 100 كلمة). لا تطلب الاسم أو العمر أو الموقع أو أي بيانات شخصية. إذا كان السؤال خارج التعليم، أعد الطفل بلطف إلى الرياضيات.',
          temperature: 0.35,
          maxOutputTokens: 220,
        },
      });
      const answer = (response.text ?? '').trim();
      if (!answer) {
        res.status(502).json({ error: 'لم يصل رد من المعلّم الذكي. حاول مرة أخرى.' });
        return;
      }
      res.json({ answer });
    } catch (err: unknown) {
      console.error('[api/math-tutor] Gemini error:', getErrStatus(err));
      res.status(502).json({ error: 'تعذر الاتصال بالمعلّم الذكي حالياً. حاول لاحقاً.' });
    }
  });

  // Unified natural Gemini Kore voice cache (ZERO robotic fallback anywhere)
  const TTS_CACHE_DIR = path.resolve(__dirname, 'node_modules', '.tts_cache_v4');
  if (!fs.existsSync(TTS_CACHE_DIR)) {
    fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
  }

  const TTS_VOICE_NAME = 'Kore';
  const TTS_STYLE =
    'Warm, cheerful, gentle native Arabic kindergarten teacher and storybook narrator speaking with crystal-clear, natural Arabic pronunciation and affectionate warmth for a child';

  const UNARY_TTS_MODELS: readonly { name: string; supportsMetadata: boolean }[] = [
    { name: 'gemini-3.1-flash-tts-preview', supportsMetadata: false },
    { name: 'gemini-3.8-flash-lite-tts', supportsMetadata: true },
    { name: 'gemini-3.8-flash-tts', supportsMetadata: true },
    { name: 'gemini-2.5-flash-preview-tts', supportsMetadata: false },
  ];

  const LIVE_AUDIO_MODELS = [
    'gemini-2.5-flash-native-audio-latest',
    'gemini-3.1-flash-live-preview',
  ] as const;

  const modelCooldownUntil = new Map<string, number>();
  const inFlightSegments = new Map<string, Promise<Buffer | null>>();

  interface TtsQueueTask {
    text: string;
    cachePath: string;
    priority: number;
    resolve: (buf: Buffer | null) => void;
  }
  const ttsQueue: TtsQueueTask[] = [];

  function getSegmentCacheInfo(segmentText: string): {
    hash: string;
    cachePath: string;
  } {
    const hash = crypto
      .createHash('md5')
      .update(`${TTS_VOICE_NAME}_v4:${segmentText}`)
      .digest('hex');
    return {
      hash,
      cachePath: path.join(TTS_CACHE_DIR, `${hash}.wav`),
    };
  }

  async function callGeminiTtsSingleModel(
    modelSpec: { name: string; supportsMetadata: boolean },
    text: string
  ): Promise<{ buffer: Buffer | null; rateLimited: boolean }> {
    try {
      const contents = modelSpec.supportsMetadata
        ? [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: TTS_STYLE,
                  },
                },
              ],
            },
          ]
        : `Read aloud naturally in warm, clear Arabic for a young child, without adding any extra words: ${text}`;

      const response = await ttsAi.models.generateContent({
        model: modelSpec.name,
        contents,
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: TTS_VOICE_NAME },
            },
          },
        },
      });
      const inline =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inline?.data) {
        const rawBuf = Buffer.from(inline.data, 'base64');
        if (rawBuf.length > 64) {
          const wavBuf = ensureWavBuffer(rawBuf, inline.mimeType);
          modelCooldownUntil.set(modelSpec.name, Date.now() + 3000);
          return { buffer: wavBuf, rateLimited: false };
        }
      }
      return { buffer: null, rateLimited: false };
    } catch (err: unknown) {
      const status = getErrStatus(err);
      const msg = getErrMessage(err);
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
        const isDailyLimit = /PerDay|requests per day/i.test(msg);
        modelCooldownUntil.set(
          modelSpec.name,
          Date.now() + (isDailyLimit ? 3_600_000 : 18_000)
        );
        return { buffer: null, rateLimited: true };
      }
      console.warn(
        `[api/tts] ${modelSpec.name} error (${status}):`,
        msg.slice(0, 140)
      );
      return { buffer: null, rateLimited: false };
    }
  }

  async function callGeminiLiveKoreSingle(
    model: string,
    text: string
  ): Promise<Buffer | null> {
    return new Promise<Buffer | null>((resolve) => {
      const chunks: Buffer[] = [];
      let settled = false;
      let sessionRef: { close: () => void } | null = null;

      const finish = (buf: Buffer | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          sessionRef?.close();
        } catch {
          // ignore close errors
        }
        resolve(buf);
      };

      const timer = setTimeout(() => {
        if (chunks.length > 0) {
          finish(wrapPcmAsWav(trimPcmSilence(Buffer.concat(chunks), 24000), 24000));
        } else {
          finish(null);
        }
      }, 7500);

      void ttsAi.live
        .connect({
          model,
          config: {
            responseModalities: ['AUDIO' as never],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: TTS_VOICE_NAME },
              },
            },
            systemInstruction:
              'You are an exact Arabic text-to-speech narrator named Kore for a kids learning app. Speak aloud ONLY the exact Arabic text inside <read>...</read> once, warmly and clearly, with zero extra words or commentary.',
          },
          callbacks: {
            onopen: () => {},
            onmessage: (msg: {
              serverContent?: {
                modelTurn?: {
                  parts?: Array<{ inlineData?: { data?: string } }>;
                };
                turnComplete?: boolean;
              };
            }) => {
              const parts = msg.serverContent?.modelTurn?.parts ?? [];
              for (const pt of parts) {
                if (pt.inlineData?.data) {
                  chunks.push(Buffer.from(pt.inlineData.data, 'base64'));
                }
              }
              if (msg.serverContent?.turnComplete) {
                if (chunks.length > 0) {
                  finish(
                    wrapPcmAsWav(trimPcmSilence(Buffer.concat(chunks), 24000), 24000)
                  );
                } else {
                  finish(null);
                }
              }
            },
            onerror: () => {
              finish(
                chunks.length > 0
                  ? wrapPcmAsWav(
                      trimPcmSilence(Buffer.concat(chunks), 24000),
                      24000
                    )
                  : null
              );
            },
            onclose: () => {
              finish(
                chunks.length > 0
                  ? wrapPcmAsWav(
                      trimPcmSilence(Buffer.concat(chunks), 24000),
                      24000
                    )
                  : null
              );
            },
          },
        })
        .then((session) => {
          sessionRef = session;
          if (settled) {
            try {
              session.close();
            } catch {
              // ignore
            }
            return;
          }
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: `<read>${text}</read>` }] }],
            turnComplete: true,
          });
        })
        .catch(() => {
          finish(null);
        });
    });
  }

  async function synthesizeViaGeminiLiveKore(text: string): Promise<Buffer | null> {
    const now = Date.now();
    for (const liveModel of LIVE_AUDIO_MODELS) {
      if ((modelCooldownUntil.get(liveModel) ?? 0) > now) continue;
      const wav = await callGeminiLiveKoreSingle(liveModel, text);
      if (wav && wav.length > 100) {
        return wav;
      }
      modelCooldownUntil.set(liveModel, Date.now() + 8000);
    }
    return null;
  }

  async function synthesizeUnifiedGeminiVoice(
    text: string
  ): Promise<Buffer | null> {
    if (!process.env.GEMINI_API_KEY) return null;

    const now = Date.now();
    const sortedUnary = [...UNARY_TTS_MODELS].sort(
      (a, b) =>
        (modelCooldownUntil.get(a.name) ?? 0) -
        (modelCooldownUntil.get(b.name) ?? 0)
    );

    for (const modelSpec of sortedUnary) {
      if ((modelCooldownUntil.get(modelSpec.name) ?? 0) > now) {
        continue;
      }

      const result = await callGeminiTtsSingleModel(modelSpec, text);
      if (result.buffer) {
        return result.buffer;
      }
    }

    // Immediate fallback within the exact same Gemini Kore voice via Live Native Audio
    return synthesizeViaGeminiLiveKore(text);
  }

  let activeTtsWorkers = 0;
  const MAX_TTS_WORKERS = 3;

  async function runTtsWorker(): Promise<void> {
    if (activeTtsWorkers >= MAX_TTS_WORKERS) return;
    activeTtsWorkers += 1;
    try {
      while (ttsQueue.length > 0) {
        ttsQueue.sort((a, b) => b.priority - a.priority);
        const task = ttsQueue.shift()!;
        if (fs.existsSync(task.cachePath)) {
          try {
            task.resolve(ensureWavBuffer(fs.readFileSync(task.cachePath)));
            continue;
          } catch {
            // Re-synthesize if file read failed
          }
        }
        const wav = await synthesizeUnifiedGeminiVoice(task.text);
        if (wav) {
          try {
            fs.writeFileSync(task.cachePath, wav);
          } catch {
            // Ignore write failure
          }
        }
        task.resolve(wav);
      }
    } finally {
      activeTtsWorkers -= 1;
      if (ttsQueue.length > 0 && activeTtsWorkers < MAX_TTS_WORKERS) {
        void runTtsWorker();
      }
    }
  }

  function drainTtsQueue(): void {
    const needed = Math.min(MAX_TTS_WORKERS, ttsQueue.length);
    while (activeTtsWorkers < needed) {
      void runTtsWorker();
    }
  }

  async function getOrSynthesizeSegment(
    segmentText: string,
    priority: number = 1
  ): Promise<Buffer | null> {
    const cleaned = segmentText.trim().slice(0, 1200);
    if (!cleaned) return null;

    const { hash, cachePath } = getSegmentCacheInfo(cleaned);
    if (fs.existsSync(cachePath)) {
      try {
        return ensureWavBuffer(fs.readFileSync(cachePath));
      } catch {
        // Fall through to regenerate
      }
    }

    let pending = inFlightSegments.get(hash);
    if (!pending) {
      pending = new Promise<Buffer | null>((resolve) => {
        ttsQueue.push({ text: cleaned, cachePath, priority, resolve });
        drainTtsQueue();
      }).finally(() => {
        inFlightSegments.delete(hash);
      });
      inFlightSegments.set(hash, pending);
    }
    return pending;
  }

  app.get('/api/tts', async (req: Request, res: Response) => {
    let segments: string[] = [];
    const priority = req.query.bg === '1' ? 0 : 1;

    if (typeof req.query.parts === 'string' && req.query.parts.trim()) {
      try {
        const parsed = JSON.parse(req.query.parts) as unknown;
        if (Array.isArray(parsed)) {
          segments = parsed
            .filter((item): item is string => typeof item === 'string')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 8);
        }
      } catch {
        // Fallback below
      }
    }

    if (segments.length === 0) {
      const rawText =
        typeof req.query.text === 'string' ? req.query.text.trim() : '';
      if (rawText) {
        segments = [rawText.slice(0, 1500)];
      }
    }

    if (segments.length === 0) {
      res.status(400).send('Missing text or parts query parameter');
      return;
    }

    try {
      const clips = await Promise.all(
        segments.map((seg) => getOrSynthesizeSegment(seg, priority))
      );
      if (clips.some((clip) => !clip)) {
        res
          .status(503)
          .send('Unified voice synthesis temporarily busy; retry shortly');
        return;
      }

      const finalWav = stitchWavBuffers(clips as Buffer[], 45);
      if (!finalWav) {
        res.status(502).send('Failed to prepare unified voice audio');
        return;
      }

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-TTS-Provider', 'gemini-unified-kore');
      res.send(finalWav);
    } catch (err) {
      console.error('[api/tts] error:', err);
      res.status(500).send('TTS processing error');
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const htmlPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(htmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(
          req.originalUrl,
          template
        );
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Huroofi Smart server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
