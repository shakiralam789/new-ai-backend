import { ArticlesService } from './articles.service.js';
export declare class ArticlesController {
    private readonly articlesService;
    constructor(articlesService: ArticlesService);
    findAll(page?: string, limit?: string, status?: string, topic?: string, sourceId?: string, search?: string, lang?: string, date?: string): Promise<{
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
    getFeed(userId: string, page?: string, limit?: string, lang?: string, date?: string): Promise<{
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
    getSaved(userId: string, page?: string, limit?: string, lang?: string): Promise<{
        data: any[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    findOne(id: string): Promise<{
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
    save(userId: string, articleId: string): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        articleId: string;
    }>;
    unsave(userId: string, articleId: string): Promise<{
        message: string;
    }>;
    feedback(userId: string, articleId: string, body: {
        type: string;
    }): Promise<{
        id: string;
        createdAt: Date;
        type: import("@prisma/client").$Enums.FeedbackType;
        userId: string;
        articleId: string;
    }>;
    recordRead(userId: string, articleId: string, body: {
        durationSecs?: number;
    }): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        articleId: string;
        durationSecs: number | null;
    }>;
    getStrategicQuestions(id: string, lang?: string): Promise<{
        questions: any;
        suggestedInquiries: any;
    }>;
    chatWithArticle(id: string, message: string, history?: Array<{
        role: 'user' | 'assistant';
        content: string;
    }>, lang?: string, userId?: string): Promise<{
        reply: string;
    }>;
}
