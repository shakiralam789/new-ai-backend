import { ConfigService } from '@nestjs/config';
import { AiCacheService } from '../ai-cache/ai-cache.service.js';
import { AiUsageService } from './ai-usage.service.js';
export interface IntelligenceDossier {
    whatHappened: string;
    whyItHappened: string;
    bdImplications: string;
    careerBusinessImpact: string;
    whatHappensNext: string;
    indicatorsToWatch: string[];
    topics?: string[];
    confidenceLevel: 'high' | 'medium' | 'low';
    sentiment?: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
    modelVersion?: string;
}
export declare class AiService {
    private readonly config;
    private readonly cache;
    private readonly usage;
    private readonly logger;
    private genAI;
    private readonly candidateModels;
    private readonly modelPausedUntil;
    private handleGeminiError;
    private trackedModel;
    private recordFallbackTranslation;
    private readonly ttsModels;
    synthesizeSpeech(text: string, voiceName: string, lang: 'bn' | 'en', metadata?: Record<string, unknown>, onAudio?: (pcm: Buffer, mimeType: string) => void): Promise<Buffer | null>;
    private isModelPaused;
    private isGeminiAvailable;
    constructor(config: ConfigService, cache: AiCacheService, usage: AiUsageService);
    private initGemini;
    isAvailable(): boolean;
    generateIntelligence(title: string, summary: string, sourceName: string): Promise<IntelligenceDossier | null>;
    fallbackTranslate(text: string, targetLang?: 'bn' | 'en'): Promise<string>;
    tryFallbackTranslate(text: string, targetLang?: 'bn' | 'en'): Promise<string | null>;
    translateArticleToBangla(article: {
        title: string;
        summary?: string | null;
        content?: string | null;
        dossier?: {
            whatHappened?: string | null;
            whyItHappened?: string | null;
            bdImplications?: string | null;
            careerBusinessImpact?: string | null;
            whatHappensNext?: string | null;
            indicatorsToWatch?: string[] | null;
        } | null;
    }): Promise<{
        titleBn: string;
        summaryBn: string;
        contentBn: string;
        dossierBn?: {
            whatHappened?: string;
            whyItHappened?: string;
            bdImplications?: string;
            careerBusinessImpact?: string;
            whatHappensNext?: string;
            indicatorsToWatch?: string[];
        };
    } | null>;
    translateArticleToEnglish(article: {
        title: string;
        summary?: string | null;
        content?: string | null;
        dossier?: {
            whatHappened?: string | null;
            whyItHappened?: string | null;
            bdImplications?: string | null;
            careerBusinessImpact?: string | null;
            whatHappensNext?: string | null;
            indicatorsToWatch?: string[] | null;
        } | null;
    }): Promise<{
        titleEn: string;
        summaryEn: string;
        contentEn: string;
        dossierEn?: {
            whatHappened?: string;
            whyItHappened?: string;
            bdImplications?: string;
            careerBusinessImpact?: string;
            whatHappensNext?: string;
            indicatorsToWatch?: string[];
        };
    } | null>;
    batchTranslateHeadlinesToEnglish(articles: {
        id: string;
        title: string;
        summary?: string | null;
    }[]): Promise<{
        id: string;
        titleEn: string;
        summaryEn?: string;
    }[]>;
    batchTranslateHeadlinesToBangla(articles: {
        id: string;
        title: string;
        summary?: string | null;
    }[]): Promise<{
        id: string;
        titleBn: string;
        summaryBn?: string;
    }[]>;
    generateStrategicQuestions(article: {
        title: string;
        summary?: string | null;
        content?: string | null;
        sourceName?: string | null;
    }, targetLang?: string): Promise<{
        questions: Array<{
            question: string;
            answer: string;
        }>;
        suggestedInquiries: string[];
    } | null>;
    chatWithArticle(article: {
        title: string;
        summary?: string | null;
        content?: string | null;
        sourceName?: string | null;
    }, userMessage: string, history?: Array<{
        role: 'user' | 'assistant';
        content: string;
    }>, lang?: string, userId?: string | null, userProfession?: string | null): Promise<string>;
}
