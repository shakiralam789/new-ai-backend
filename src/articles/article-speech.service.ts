import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PassThrough, type Readable } from 'node:stream';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
import { ArticlesService } from './articles.service.js';
import { wavHeader } from '../ai/wav.js';
import type { SpeechMode, SpeechVoice } from './speech-voices.js';
import { alignSpeech, type SegmentTiming } from './speech-align.js';

/** One sentence and its words. The words are what the timing and the highlighting refer to. */
export interface SpeechSentence {
  text: string;
  words: string[];
}
/** A run of sentences voiced in one audio request. */
export interface SpeechSegment {
  sentences: SpeechSentence[];
}

/** Safety limit for a "full article" (stored article text is at most ~10,000 characters). */
const MAX_FULL_CHARS = 20_000;
/**
 * Segment sizes. The first segment is only the first sentence (usually the headline), so its
 * audio is ready in 1-2 seconds; the second is short so it is ready before the first ends;
 * later ones are longer (~1 min of speech) to keep the number of AI requests down. Each is
 * generated only when playback gets near it.
 */
const SECOND_SEGMENT_CHARS = 400;
const SEGMENT_CHARS = 900;
/** How long a built plan is reused. */
const PLAN_TTL_MS = 10 * 60_000;
/**
 * Bump to discard previously generated audio (v2: no spoken style instruction). The player
 * puts it in audio URLs, so browsers that cached old audio fetch the new one too.
 */
export const SPEECH_CACHE_VERSION = 'v2';

/**
 * Turns an article into spoken audio with a Gemini voice, one segment at a time.
 *
 * Each (voice, language, segment text) is generated once and saved under uploads/audio, then
 * served from disk to every listener. When Gemini can't produce audio the request fails
 * with code TTS_UNAVAILABLE and the frontend reads the article with the browser's voice.
 */
@Injectable()
export class ArticleSpeechService {
  private readonly logger = new Logger(ArticleSpeechService.name);
  private readonly cacheDir = join(process.cwd(), 'uploads', 'audio');
  /** Generations in progress, so concurrent requests for the same audio call Gemini once. */
  private readonly inFlight = new Map<string, Generation>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly articles: ArticlesService,
  ) {}

  /**
   * Splits the article's reading into segments of whole sentences. The first segment is
   * short so its audio is ready in a couple of seconds; later ones are generated while
   * earlier ones play (like video buffering).
   */
  /** Recent plans: every segment request needs the plan, and building one may fetch the page. */
  private readonly plans = new Map<string, { at: number; segments: Promise<SpeechSegment[]> }>();

  getPlan(articleId: string, lang: 'bn' | 'en', mode: SpeechMode): Promise<SpeechSegment[]> {
    const key = `${articleId}|${lang}|${mode}`;
    const now = Date.now();
    const hit = this.plans.get(key);
    if (hit && now - hit.at < PLAN_TTL_MS) return hit.segments;
    for (const [k, v] of this.plans) if (now - v.at >= PLAN_TTL_MS) this.plans.delete(k);
    const segments = this.buildPlan(articleId, lang, mode);
    this.plans.set(key, { at: now, segments });
    segments.catch(() => this.plans.delete(key));
    return segments;
  }

  private async buildPlan(articleId: string, lang: 'bn' | 'en', mode: SpeechMode): Promise<SpeechSegment[]> {
    // findById loads the publisher's full text when only the feed teaser is stored, the same
    // text the article page shows, so "full article" reads the whole story.
    const article: ArticleText = await this.articles.findById(articleId);

    if (mode === 'full' && !buildFullBody(article, lang)) {
      // Reading in the other language: use the translation the article page shows (cached).
      try {
        const t = await this.articles.translateArticle(articleId, lang);
        if (lang === 'en') article.contentEn = t?.contentEn ?? article.contentEn;
        else article.contentBn = t?.contentBn ?? article.contentBn;
      } catch (err: any) {
        this.logger.warn(`No ${lang} translation to read for ${articleId}: ${err.message}`);
      }
    }

    const script = buildScript(article, lang, mode);
    if (!script) {
      throw new UnprocessableEntityException({
        code: 'NO_TEXT_IN_LANGUAGE',
        message: `This article has no ${lang === 'bn' ? 'Bangla' : 'English'} text to read yet.`,
      });
    }
    return planSegments(script);
  }

  /**
   * Audio for one segment. Cached audio is returned as a file. Otherwise Gemini starts
   * generating it and the audio is returned as a live stream that begins with the first
   * piece Gemini sends (about a second), like a video starting before it has downloaded.
   * Rejects with TTS_UNAVAILABLE if Gemini fails before producing any audio.
   */
  async openSegmentAudio(
    articleId: string,
    index: number,
    voice: SpeechVoice,
    lang: 'bn' | 'en',
    mode: SpeechMode,
  ): Promise<{ file: string } | { stream: Readable }> {
    const target = await this.resolveSegment(articleId, index, voice, lang, mode);
    if (await this.ensureCached(target)) return { file: target.files.audio };
    const generation = this.inFlight.get(target.key) ?? this.startGeneration(target, articleId);
    await generation.firstAudio;
    return { stream: generation.listen() };
  }

  /** Word timing of a segment: when each sentence and word starts and ends in its audio. */
  async getSegmentTiming(
    articleId: string,
    index: number,
    voice: SpeechVoice,
    lang: 'bn' | 'en',
    mode: SpeechMode,
  ): Promise<SegmentTiming> {
    const target = await this.resolveSegment(articleId, index, voice, lang, mode);
    if (!(await this.ensureCached(target))) {
      // Wait for the audio being generated (or generate it): timing needs the whole clip.
      await (this.inFlight.get(target.key) ?? this.startGeneration(target, articleId)).done;
    }
    return JSON.parse(await readFile(target.files.timing, 'utf8')) as SegmentTiming;
  }

  private async resolveSegment(
    articleId: string,
    index: number,
    voice: SpeechVoice,
    lang: 'bn' | 'en',
    mode: SpeechMode,
  ): Promise<SegmentTarget> {
    const segments = await this.getPlan(articleId, lang, mode);
    const segment = segments[index];
    if (!segment) throw new NotFoundException('No such speech segment');
    const text = segment.sentences.map((s) => s.text).join(' ');
    const key = createHash('sha256').update(`${SPEECH_CACHE_VERSION}|${voice}|${lang}|${text}`).digest('hex').slice(0, 40);
    return {
      key,
      text,
      segment,
      voice,
      lang,
      files: { audio: join(this.cacheDir, `${key}.wav`), timing: join(this.cacheDir, `${key}.timing.json`) },
    };
  }

  /** True when the segment's audio is on disk (its timing is recreated if missing). */
  private async ensureCached(target: SegmentTarget): Promise<boolean> {
    if (!(await exists(target.files.audio))) return false;
    if (!(await exists(target.files.timing))) await this.writeTiming(target.files, target.segment);
    return true;
  }

  /**
   * Starts generating a segment and registers it so concurrent requests share it.
   * `listen()` gives a WAV stream of the audio so far plus whatever follows, so every
   * request for this segment hears it live, whenever it arrives.
   */
  private startGeneration(target: SegmentTarget, articleId: string): Generation {
    let header: Buffer | null = null;
    const pieces: Buffer[] = [];
    const listeners = new Set<PassThrough>();
    let finished = false;
    let markStarted: () => void = () => undefined;
    let markFailed: (err: unknown) => void = () => undefined;
    const firstAudio = new Promise<void>((resolve, reject) => {
      markStarted = resolve;
      markFailed = reject;
    });
    firstAudio.catch(() => undefined);

    const job = (async (): Promise<SegmentFiles> => {
      const audio = await this.aiService.synthesizeSpeech(
        target.text,
        target.voice,
        target.lang,
        { articleId },
        (pcm, mimeType) => {
          if (!header) {
            header = wavHeader(mimeType);
            markStarted();
          }
          pieces.push(pcm);
          for (const listener of listeners) if (!listener.destroyed) listener.write(pcm);
        },
      );
      if (!audio) {
        throw new ServiceUnavailableException({
          code: 'TTS_UNAVAILABLE',
          message: 'AI voice is unavailable right now. Use the device voice instead.',
        });
      }
      finished = true;
      for (const listener of listeners) listener.end();
      await mkdir(this.cacheDir, { recursive: true });
      // Timing first, then audio: once the audio file exists, its timing is there too.
      await this.writeTiming(target.files, target.segment, audio);
      await writeAtomic(target.files.audio, audio);
      this.logger.log(
        `🔊 Generated ${target.voice} ${target.lang} audio for article ${articleId} (${Math.round(audio.length / 1024)} KB)`,
      );
      return target.files;
    })();

    job.catch((err) => {
      markFailed(err);
      const error = err instanceof Error ? err : new Error(String(err));
      for (const listener of listeners) listener.destroy(error);
    });
    const done = job.finally(() => this.inFlight.delete(target.key));
    done.catch(() => undefined);

    const generation: Generation = {
      firstAudio,
      done,
      listen: () => {
        const listener = new PassThrough();
        if (header) listener.write(header);
        for (const piece of pieces) listener.write(piece);
        if (finished) listener.end();
        else {
          listeners.add(listener);
          listener.on('close', () => listeners.delete(listener));
        }
        return listener;
      },
    };
    this.inFlight.set(target.key, generation);
    return generation;
  }

  /** Aligns the segment's words to its audio and saves the result. */
  private async writeTiming(files: SegmentFiles, segment: SpeechSegment, audio?: Buffer): Promise<void> {
    const wav = audio ?? (await readFile(files.audio));
    const timing = alignSpeech(
      wav,
      segment.sentences.map((s) => s.words),
    );
    await writeAtomic(files.timing, Buffer.from(JSON.stringify(timing)));
  }
}

interface SegmentFiles {
  audio: string;
  timing: string;
}

interface Generation {
  /** Settles when the first audio arrives; rejects if no audio could be made. */
  firstAudio: Promise<void>;
  /** Resolves once audio and timing are saved. */
  done: Promise<SegmentFiles>;
  /** A WAV stream of this audio: what was generated so far, then the rest as it comes. */
  listen: () => Readable;
}

interface SegmentTarget {
  key: string;
  text: string;
  segment: SpeechSegment;
  voice: SpeechVoice;
  lang: 'bn' | 'en';
  files: SegmentFiles;
}

/** Writes then renames, so a half-written file is never served. */
async function writeAtomic(file: string, data: Buffer): Promise<void> {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

type ArticleText = {
  language: string;
  title: string;
  summary: string | null;
  content: string | null;
  titleBn: string | null;
  summaryBn: string | null;
  contentBn: string | null;
  titleEn: string | null;
  summaryEn: string | null;
  contentEn: string | null;
};

function isMostlyBangla(text: string | null | undefined): boolean {
  if (!text) return false;
  const bangla = text.match(/[ঀ-৿]/g)?.length ?? 0;
  return bangla > text.length * 0.3;
}

/** Removes HTML tags and common entities, and collapses whitespace. */
function clean(text: string | null | undefined): string {
  return (text ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/(?:https?:\/\/|www\.)\S+/gi, ' ') // links are never read aloud
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cuts text at the last sentence end before `max` characters. */
function cutAtSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const end = Math.max(slice.lastIndexOf('। '), slice.lastIndexOf('. '), slice.lastIndexOf('? '), slice.lastIndexOf('! '));
  return end > max * 0.5 ? slice.slice(0, end + 1) : slice;
}

/** The article body in `lang` (original or a real translation), or '' if there is none. */
function buildFullBody(article: ArticleText, lang: 'bn' | 'en'): string {
  const original = article.language === 'bn' || isMostlyBangla(article.title) ? 'bn' : 'en';
  if (lang === original) return clean(article.content);
  const translated = lang === 'bn' ? article.contentBn : article.contentEn;
  const ok = lang === 'bn' ? isMostlyBangla(translated) : Boolean(translated) && !isMostlyBangla(translated);
  return ok ? clean(translated) : '';
}

/**
 * Picks the text to read in the requested language: the original when the article is
 * already in that language, otherwise the stored translation (only if it really is in
 * that language). Returns null when there is no text in that language.
 */
export function buildScript(article: ArticleText, lang: 'bn' | 'en', mode: SpeechMode): string | null {
  const original = article.language === 'bn' || isMostlyBangla(article.title) ? 'bn' : 'en';
  const fits = (t: string | null) => (lang === 'bn' ? isMostlyBangla(t) : Boolean(t) && !isMostlyBangla(t));

  const pick = (orig: string | null, bn: string | null, en: string | null) => {
    if (lang === original) return orig;
    const translated = lang === 'bn' ? bn : en;
    return fits(translated) ? translated : null;
  };

  const title = clean(pick(article.title, article.titleBn, article.titleEn));
  if (!title) return null;
  const summary = clean(pick(article.summary, article.summaryBn, article.summaryEn));
  const body = mode === 'full' ? buildFullBody(article, lang) || summary : summary;

  const end = /[।.!?]$/.test(title) ? '' : lang === 'bn' ? '।' : '.';
  const text = body && body !== title ? `${title}${end}\n\n${body}` : `${title}${end}`;
  return cutAtSentence(text, mode === 'full' ? MAX_FULL_CHARS : 1200);
}

/** Splits text into sentences (Bangla dari and . ! ?), keeping each sentence's punctuation. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[।.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/** Words as spoken and highlighted: whitespace-separated, punctuation kept on the word. */
export function splitWords(sentence: string): string[] {
  return sentence.split(/\s+/).filter(Boolean);
}

/**
 * Groups sentences into audio segments. The first segment is the first sentence alone, so
 * the first audio is ready fast; later segments hold about SEGMENT_CHARS each.
 */
export function planSegments(script: string): SpeechSegment[] {
  const segments: SpeechSegment[] = [];
  let current: SpeechSentence[] = [];
  let length = 0;
  for (const text of splitSentences(script)) {
    const words = splitWords(text);
    if (words.length === 0) continue;
    const limit = segments.length === 1 ? SECOND_SEGMENT_CHARS : SEGMENT_CHARS;
    const full = segments.length === 0 ? current.length > 0 : length + text.length > limit;
    if (current.length > 0 && full) {
      segments.push({ sentences: current });
      current = [];
      length = 0;
    }
    current.push({ text: words.join(' '), words });
    length += text.length + 1;
  }
  if (current.length > 0) segments.push({ sentences: current });
  return segments;
}
