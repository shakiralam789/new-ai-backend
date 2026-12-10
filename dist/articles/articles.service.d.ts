import { OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
import { AiCacheService } from '../ai-cache/ai-cache.service.js';
export declare class ArticlesService implements OnModuleInit {
    private readonly prisma;
    private readonly aiService;
    private readonly cache;
    private readonly logger;
    private pgTrgmAvailable;
    constructor(prisma: PrismaService, aiService: AiService, cache: AiCacheService);
    onModuleInit(): Promise<void>;
    private initFuzzySearch;
    getDateFilter(dateStr?: string): Promise<{
        gte: Date;
        lte: Date;
        dateStr: string;
    } | null>;
    findAll(params: {
        page?: number;
        limit?: number;
        status?: string;
        topic?: string;
        sourceId?: string;
        search?: string;
        lang?: string;
        date?: string;
    }): Promise<{
        data: any[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            date: string;
            isCurrentDate: boolean;
        };
    }>;
    private escapeLikePattern;
    private bigramSimilarity;
    private fuzzySearchArticles;
    getPersonalizedFeed(userId: string, params: {
        page?: number;
        limit?: number;
        lang?: string;
        date?: string;
    }): Promise<{
        data: any[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            userInterests: string[];
            date: string;
            isCurrentDate: boolean;
        };
    }>;
    findById(id: string): Promise<{
        topics: {
            id: string;
            articleId: string;
            topic: string;
            confidence: number;
        }[];
        source: {
            name: string;
            id: string;
            domain: string;
            reliabilityRating: number;
        };
        entities: {
            id: string;
            articleId: string;
            confidence: number;
            entityType: string;
            entityName: string;
        }[];
        analyses: ({
            evidence: {
                id: string;
                evidence: string;
                analysisId: string;
                claim: string;
                sourceUrl: string | null;
                evidenceType: string;
            }[];
        } & {
            id: string;
            createdAt: Date;
            articleId: string;
            modelVersion: string | null;
            bdImplications: string | null;
            whatChanged: string | null;
            whyItMatters: string | null;
            firstOrderEffects: string[];
            secondOrderEffects: string[];
            risks: string[];
            opportunities: string[];
            timeHorizon: string | null;
            confidenceLevel: string | null;
            missingInfo: string[];
            uncertainties: string[];
            alternativeExplanations: string[];
            whatToMonitor: string[];
        })[];
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        summary: string | null;
        status: import("@prisma/client").$Enums.ArticleStatus;
        modelVersion: string | null;
        titleBn: string | null;
        summaryBn: string | null;
        contentBn: string | null;
        titleEn: string | null;
        summaryEn: string | null;
        contentEn: string | null;
        title: string;
        author: string | null;
        content: string | null;
        sourceId: string;
        canonicalUrl: string;
        originalUrl: string;
        strategicQuestionsBn: import("@prisma/client/runtime/client").JsonValue | null;
        strategicQuestionsEn: import("@prisma/client/runtime/client").JsonValue | null;
        imageUrl: string | null;
        language: string;
        publishedAt: Date | null;
        ingestedAt: Date;
        nationalScore: number;
        freshnessScore: number;
        qualityScore: number;
        isDuplicate: boolean;
        duplicateOfId: string | null;
        processingError: string | null;
    }>;
    private resolveCoverImage;
    translateArticle(id: string, targetLang?: string, userId?: string): Promise<{
        titleBn: string;
        summaryBn: string | null;
        contentBn: any;
        title: string;
        summary: string | null;
        content: any;
        dossierBn: {
            whatHappened: string | null;
            whyItHappened: string | null;
            bdImplications: string | null;
            careerBusinessImpact: string;
            whatHappensNext: string;
            indicatorsToWatch: string[];
        } | undefined;
        titleEn?: undefined;
        summaryEn?: undefined;
        contentEn?: undefined;
        dossierEn?: undefined;
    } | {
        title: string;
        summary: string;
        content: string;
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
        titleEn?: undefined;
        summaryEn?: undefined;
        contentEn?: undefined;
        dossierEn?: undefined;
    } | {
        titleEn: string;
        summaryEn: string | null;
        contentEn: string | null;
        title: string;
        summary: string | null;
        content: string | null;
        dossierEn: {
            whatHappened: string | null;
            whyItHappened: string | null;
            bdImplications: string | null;
            careerBusinessImpact: string;
            whatHappensNext: string;
            indicatorsToWatch: string[];
        } | undefined;
        titleBn?: undefined;
        summaryBn?: undefined;
        contentBn?: undefined;
        dossierBn?: undefined;
    } | {
        title: string;
        summary: string;
        content: string;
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
        titleBn?: undefined;
        summaryBn?: undefined;
        contentBn?: undefined;
        dossierBn?: undefined;
    } | {
        titleBn: string;
        summaryBn: string | null;
        contentBn: string | null;
        titleEn: string;
        summaryEn: string | null;
        contentEn: string | null;
        title: string;
        summary: string | null;
        content: string | null;
        dossierBn?: undefined;
        dossierEn?: undefined;
    } | null>;
    enrichArticleContent(article: {
        id: string;
        title: string;
        summary?: string | null;
        content?: string | null;
        canonicalUrl?: string | null;
        source?: {
            name: string;
        } | null;
        language?: string | null;
    }): Promise<string | null>;
    private scrapeWebArticle;
    private isValidNewsParagraph;
    private assertArticleExists;
    saveArticle(userId: string, articleId: string): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        articleId: string;
    }>;
    unsaveArticle(userId: string, articleId: string): Promise<{
        message: string;
    }>;
    getSavedArticles(userId: string, page?: number, limit?: number, lang?: string): Promise<{
        data: any[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    ensureTranslations(articles: any[], targetLang?: string): Promise<any[]>;
    addFeedback(userId: string, articleId: string, rawType: string): Promise<{
        id: string;
        createdAt: Date;
        type: import("@prisma/client").$Enums.FeedbackType;
        userId: string;
        articleId: string;
    }>;
    recordReading(userId: string, articleId: string, durationSecs?: number): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        articleId: string;
        durationSecs: number | null;
    }>;
    getStrategicQuestions(articleId: string, lang?: string): Promise<{
        questions: any;
        suggestedInquiries: any;
    }>;
    chatWithArticle(articleId: string, message: string, history?: Array<{
        role: 'user' | 'assistant';
        content: string;
    }>, lang?: string, userId?: string | null): Promise<{
        reply: string;
    }>;
}
