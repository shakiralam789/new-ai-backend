import { type Readable } from 'node:stream';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
import { ArticlesService } from './articles.service.js';
import type { SpeechMode, SpeechVoice } from './speech-voices.js';
import { type SegmentTiming } from './speech-align.js';
export interface SpeechSentence {
    text: string;
    words: string[];
}
export interface SpeechSegment {
    sentences: SpeechSentence[];
}
export declare const SPEECH_CACHE_VERSION = "v2";
export declare class ArticleSpeechService {
    private readonly prisma;
    private readonly aiService;
    private readonly articles;
    private readonly logger;
    private readonly cacheDir;
    private readonly inFlight;
    constructor(prisma: PrismaService, aiService: AiService, articles: ArticlesService);
    private readonly plans;
    getPlan(articleId: string, lang: 'bn' | 'en', mode: SpeechMode): Promise<SpeechSegment[]>;
    private buildPlan;
    openSegmentAudio(articleId: string, index: number, voice: SpeechVoice, lang: 'bn' | 'en', mode: SpeechMode): Promise<{
        file: string;
    } | {
        stream: Readable;
    }>;
    getSegmentTiming(articleId: string, index: number, voice: SpeechVoice, lang: 'bn' | 'en', mode: SpeechMode): Promise<SegmentTiming>;
    private resolveSegment;
    private ensureCached;
    private startGeneration;
    private writeTiming;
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
export declare function buildScript(article: ArticleText, lang: 'bn' | 'en', mode: SpeechMode): string | null;
export declare function splitSentences(text: string): string[];
export declare function splitWords(sentence: string): string[];
export declare function planSegments(script: string): SpeechSegment[];
export {};
