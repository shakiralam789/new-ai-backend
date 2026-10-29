import { ArticlesService } from './articles.service.js';
export declare class ArticlesController {
    private readonly articlesService;
    constructor(articlesService: ArticlesService);
    findAll(page?: string, limit?: string, status?: string, topic?: string, sourceId?: string, search?: string): Promise<{
        data: ({
            topics: {
                topic: string;
                confidence: number;
            }[];
            source: {
                name: string;
                id: string;
                domain: string;
                reliabilityRating: number;
            };
            analyses: {
                id: string;
                createdAt: Date;
                articleId: string;
                confidenceLevel: string | null;
                modelVersion: string | null;
                bdImplications: string | null;
                whatChanged: string | null;
                whyItMatters: string | null;
                firstOrderEffects: string[];
                secondOrderEffects: string[];
                risks: string[];
                opportunities: string[];
                timeHorizon: string | null;
                missingInfo: string[];
                uncertainties: string[];
                alternativeExplanations: string[];
                whatToMonitor: string[];
            }[];
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            summary: string | null;
            modelVersion: string | null;
            titleBn: string | null;
            summaryBn: string | null;
            title: string;
            author: string | null;
            content: string | null;
            sourceId: string;
            canonicalUrl: string;
            originalUrl: string;
            imageUrl: string | null;
            language: string;
            publishedAt: Date | null;
            ingestedAt: Date;
            status: import("@prisma/client").$Enums.ArticleStatus;
            nationalScore: number;
            freshnessScore: number;
            qualityScore: number;
            isDuplicate: boolean;
            duplicateOfId: string | null;
            processingError: string | null;
        })[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    getFeed(userId: string, page?: string, limit?: string): Promise<{
        data: {
            isAiRecommended: boolean;
            matchedInterests: string[];
            recommendationReason: string;
            topics: {
                topic: string;
                confidence: number;
            }[];
            source: {
                name: string;
                id: string;
                domain: string;
                reliabilityRating: number;
            };
            analyses: {
                id: string;
                createdAt: Date;
                articleId: string;
                confidenceLevel: string | null;
                modelVersion: string | null;
                bdImplications: string | null;
                whatChanged: string | null;
                whyItMatters: string | null;
                firstOrderEffects: string[];
                secondOrderEffects: string[];
                risks: string[];
                opportunities: string[];
                timeHorizon: string | null;
                missingInfo: string[];
                uncertainties: string[];
                alternativeExplanations: string[];
                whatToMonitor: string[];
            }[];
            id: string;
            createdAt: Date;
            updatedAt: Date;
            summary: string | null;
            modelVersion: string | null;
            titleBn: string | null;
            summaryBn: string | null;
            title: string;
            author: string | null;
            content: string | null;
            sourceId: string;
            canonicalUrl: string;
            originalUrl: string;
            imageUrl: string | null;
            language: string;
            publishedAt: Date | null;
            ingestedAt: Date;
            status: import("@prisma/client").$Enums.ArticleStatus;
            nationalScore: number;
            freshnessScore: number;
            qualityScore: number;
            isDuplicate: boolean;
            duplicateOfId: string | null;
            processingError: string | null;
        }[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            userInterests: string[];
        };
    }>;
    getSaved(userId: string, page?: string, limit?: string): Promise<{
        data: ({
            topics: {
                topic: string;
            }[];
            source: {
                name: string;
                id: string;
                domain: string;
            };
            analyses: {
                id: string;
                createdAt: Date;
                articleId: string;
                confidenceLevel: string | null;
                modelVersion: string | null;
                bdImplications: string | null;
                whatChanged: string | null;
                whyItMatters: string | null;
                firstOrderEffects: string[];
                secondOrderEffects: string[];
                risks: string[];
                opportunities: string[];
                timeHorizon: string | null;
                missingInfo: string[];
                uncertainties: string[];
                alternativeExplanations: string[];
                whatToMonitor: string[];
            }[];
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            summary: string | null;
            modelVersion: string | null;
            titleBn: string | null;
            summaryBn: string | null;
            title: string;
            author: string | null;
            content: string | null;
            sourceId: string;
            canonicalUrl: string;
            originalUrl: string;
            imageUrl: string | null;
            language: string;
            publishedAt: Date | null;
            ingestedAt: Date;
            status: import("@prisma/client").$Enums.ArticleStatus;
            nationalScore: number;
            freshnessScore: number;
            qualityScore: number;
            isDuplicate: boolean;
            duplicateOfId: string | null;
            processingError: string | null;
        })[];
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
            confidenceLevel: string | null;
            modelVersion: string | null;
            bdImplications: string | null;
            whatChanged: string | null;
            whyItMatters: string | null;
            firstOrderEffects: string[];
            secondOrderEffects: string[];
            risks: string[];
            opportunities: string[];
            timeHorizon: string | null;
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
        modelVersion: string | null;
        titleBn: string | null;
        summaryBn: string | null;
        title: string;
        author: string | null;
        content: string | null;
        sourceId: string;
        canonicalUrl: string;
        originalUrl: string;
        imageUrl: string | null;
        language: string;
        publishedAt: Date | null;
        ingestedAt: Date;
        status: import("@prisma/client").$Enums.ArticleStatus;
        nationalScore: number;
        freshnessScore: number;
        qualityScore: number;
        isDuplicate: boolean;
        duplicateOfId: string | null;
        processingError: string | null;
    }>;
    translateArticle(id: string, targetLang?: string): Promise<{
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
    } | {
        titleBn: string;
        summaryBn: string | null;
        contentBn: string | null;
        dossierBn: {
            whatHappened: string | null;
            whyItHappened: string | null;
            bdImplications: string | null;
            careerBusinessImpact: string;
            whatHappensNext: string;
            indicatorsToWatch: string[];
        } | undefined;
    } | {
        titleBn: string;
        summaryBn: string | null;
        contentBn: string | null;
        dossierBn?: undefined;
    }>;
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
        userId: string;
        articleId: string;
        type: import("@prisma/client").$Enums.FeedbackType;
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
}
