var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ArticleSpeechService_1;
import { Injectable, Logger, NotFoundException, ServiceUnavailableException, UnprocessableEntityException, } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
import { ArticlesService } from './articles.service.js';
import { wavHeader } from '../ai/wav.js';
import { alignSpeech } from './speech-align.js';
const MAX_FULL_CHARS = 20_000;
const SECOND_SEGMENT_CHARS = 400;
const SEGMENT_CHARS = 900;
const PLAN_TTL_MS = 10 * 60_000;
export const SPEECH_CACHE_VERSION = 'v2';
let ArticleSpeechService = ArticleSpeechService_1 = class ArticleSpeechService {
    prisma;
    aiService;
    articles;
    logger = new Logger(ArticleSpeechService_1.name);
    cacheDir = join(process.cwd(), 'uploads', 'audio');
    inFlight = new Map();
    constructor(prisma, aiService, articles) {
        this.prisma = prisma;
        this.aiService = aiService;
        this.articles = articles;
    }
    plans = new Map();
    getPlan(articleId, lang, mode) {
        const key = `${articleId}|${lang}|${mode}`;
        const now = Date.now();
        const hit = this.plans.get(key);
        if (hit && now - hit.at < PLAN_TTL_MS)
            return hit.segments;
        for (const [k, v] of this.plans)
            if (now - v.at >= PLAN_TTL_MS)
                this.plans.delete(k);
        const segments = this.buildPlan(articleId, lang, mode);
        this.plans.set(key, { at: now, segments });
        segments.catch(() => this.plans.delete(key));
        return segments;
    }
    async buildPlan(articleId, lang, mode) {
        const article = await this.articles.findById(articleId);
        if (mode === 'full' && !buildFullBody(article, lang)) {
            try {
                const t = await this.articles.translateArticle(articleId, lang);
                if (lang === 'en')
                    article.contentEn = t?.contentEn ?? article.contentEn;
                else
                    article.contentBn = t?.contentBn ?? article.contentBn;
            }
            catch (err) {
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
    async openSegmentAudio(articleId, index, voice, lang, mode) {
        const target = await this.resolveSegment(articleId, index, voice, lang, mode);
        if (await this.ensureCached(target))
            return { file: target.files.audio };
        const generation = this.inFlight.get(target.key) ?? this.startGeneration(target, articleId);
        await generation.firstAudio;
        return { stream: generation.listen() };
    }
    async getSegmentTiming(articleId, index, voice, lang, mode) {
        const target = await this.resolveSegment(articleId, index, voice, lang, mode);
        if (!(await this.ensureCached(target))) {
            await (this.inFlight.get(target.key) ?? this.startGeneration(target, articleId)).done;
        }
        return JSON.parse(await readFile(target.files.timing, 'utf8'));
    }
    async resolveSegment(articleId, index, voice, lang, mode) {
        const segments = await this.getPlan(articleId, lang, mode);
        const segment = segments[index];
        if (!segment)
            throw new NotFoundException('No such speech segment');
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
    async ensureCached(target) {
        if (!(await exists(target.files.audio)))
            return false;
        if (!(await exists(target.files.timing)))
            await this.writeTiming(target.files, target.segment);
        return true;
    }
    startGeneration(target, articleId) {
        let header = null;
        const pieces = [];
        const listeners = new Set();
        let finished = false;
        let markStarted = () => undefined;
        let markFailed = () => undefined;
        const firstAudio = new Promise((resolve, reject) => {
            markStarted = resolve;
            markFailed = reject;
        });
        firstAudio.catch(() => undefined);
        const job = (async () => {
            const audio = await this.aiService.synthesizeSpeech(target.text, target.voice, target.lang, { articleId }, (pcm, mimeType) => {
                if (!header) {
                    header = wavHeader(mimeType);
                    markStarted();
                }
                pieces.push(pcm);
                for (const listener of listeners)
                    if (!listener.destroyed)
                        listener.write(pcm);
            });
            if (!audio) {
                throw new ServiceUnavailableException({
                    code: 'TTS_UNAVAILABLE',
                    message: 'AI voice is unavailable right now. Use the device voice instead.',
                });
            }
            finished = true;
            for (const listener of listeners)
                listener.end();
            await mkdir(this.cacheDir, { recursive: true });
            await this.writeTiming(target.files, target.segment, audio);
            await writeAtomic(target.files.audio, audio);
            this.logger.log(`🔊 Generated ${target.voice} ${target.lang} audio for article ${articleId} (${Math.round(audio.length / 1024)} KB)`);
            return target.files;
        })();
        job.catch((err) => {
            markFailed(err);
            const error = err instanceof Error ? err : new Error(String(err));
            for (const listener of listeners)
                listener.destroy(error);
        });
        const done = job.finally(() => this.inFlight.delete(target.key));
        done.catch(() => undefined);
        const generation = {
            firstAudio,
            done,
            listen: () => {
                const listener = new PassThrough();
                if (header)
                    listener.write(header);
                for (const piece of pieces)
                    listener.write(piece);
                if (finished)
                    listener.end();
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
    async writeTiming(files, segment, audio) {
        const wav = audio ?? (await readFile(files.audio));
        const timing = alignSpeech(wav, segment.sentences.map((s) => s.words));
        await writeAtomic(files.timing, Buffer.from(JSON.stringify(timing)));
    }
};
ArticleSpeechService = ArticleSpeechService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        AiService,
        ArticlesService])
], ArticleSpeechService);
export { ArticleSpeechService };
async function writeAtomic(file, data) {
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, data);
    await rename(tmp, file);
}
async function exists(path) {
    try {
        await access(path);
        return true;
    }
    catch {
        return false;
    }
}
function isMostlyBangla(text) {
    if (!text)
        return false;
    const bangla = text.match(/[ঀ-৿]/g)?.length ?? 0;
    return bangla > text.length * 0.3;
}
function clean(text) {
    return (text ?? '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/(?:https?:\/\/|www\.)\S+/gi, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ')
        .trim();
}
function cutAtSentence(text, max) {
    if (text.length <= max)
        return text;
    const slice = text.slice(0, max);
    const end = Math.max(slice.lastIndexOf('। '), slice.lastIndexOf('. '), slice.lastIndexOf('? '), slice.lastIndexOf('! '));
    return end > max * 0.5 ? slice.slice(0, end + 1) : slice;
}
function buildFullBody(article, lang) {
    const original = article.language === 'bn' || isMostlyBangla(article.title) ? 'bn' : 'en';
    if (lang === original)
        return clean(article.content);
    const translated = lang === 'bn' ? article.contentBn : article.contentEn;
    const ok = lang === 'bn' ? isMostlyBangla(translated) : Boolean(translated) && !isMostlyBangla(translated);
    return ok ? clean(translated) : '';
}
export function buildScript(article, lang, mode) {
    const original = article.language === 'bn' || isMostlyBangla(article.title) ? 'bn' : 'en';
    const fits = (t) => (lang === 'bn' ? isMostlyBangla(t) : Boolean(t) && !isMostlyBangla(t));
    const pick = (orig, bn, en) => {
        if (lang === original)
            return orig;
        const translated = lang === 'bn' ? bn : en;
        return fits(translated) ? translated : null;
    };
    const title = clean(pick(article.title, article.titleBn, article.titleEn));
    if (!title)
        return null;
    const summary = clean(pick(article.summary, article.summaryBn, article.summaryEn));
    const body = mode === 'full' ? buildFullBody(article, lang) || summary : summary;
    const end = /[।.!?]$/.test(title) ? '' : lang === 'bn' ? '।' : '.';
    const text = body && body !== title ? `${title}${end}\n\n${body}` : `${title}${end}`;
    return cutAtSentence(text, mode === 'full' ? MAX_FULL_CHARS : 1200);
}
export function splitSentences(text) {
    return text
        .split(/(?<=[।.!?])\s+|\n+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);
}
export function splitWords(sentence) {
    return sentence.split(/\s+/).filter(Boolean);
}
export function planSegments(script) {
    const segments = [];
    let current = [];
    let length = 0;
    for (const text of splitSentences(script)) {
        const words = splitWords(text);
        if (words.length === 0)
            continue;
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
    if (current.length > 0)
        segments.push({ sentences: current });
    return segments;
}
//# sourceMappingURL=article-speech.service.js.map