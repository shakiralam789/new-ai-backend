import { PrismaService } from '../prisma/prisma.service.js';
export declare class ArticlesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(params: {
        page?: number;
        limit?: number;
        status?: string;
        topic?: string;
        sourceId?: string;
        search?: string;
    }): Promise<{
        data: ({
            source: {
                name: string;
                id: string;
                domain: string;
                reliabilityRating: number;
            };
            topics: {
                topic: string;
                confidence: number;
            }[];
            analyses: {
                id: string;
                createdAt: Date;
                modelVersion: string | null;
                articleId: string;
                whatChanged: string | null;
                whyItMatters: string | null;
                bdImplications: string | null;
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
            }[];
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            summary: string | null;
            language: string;
            status: import("@prisma/client").$Enums.ArticleStatus;
            sourceId: string;
            title: string;
            canonicalUrl: string;
            originalUrl: string;
            titleBn: string | null;
            author: string | null;
            summaryBn: string | null;
            content: string | null;
            imageUrl: string | null;
            publishedAt: Date | null;
            ingestedAt: Date;
            nationalScore: number;
            freshnessScore: number;
            qualityScore: number;
            isDuplicate: boolean;
            duplicateOfId: string | null;
            processingError: string | null;
            modelVersion: string | null;
        })[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    findById(id: string): Promise<{
        source: {
            name: string;
            id: string;
            domain: string;
            reliabilityRating: number;
        };
        topics: {
            id: string;
            articleId: string;
            topic: string;
            confidence: number;
        }[];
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
            modelVersion: string | null;
            articleId: string;
            whatChanged: string | null;
            whyItMatters: string | null;
            bdImplications: string | null;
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
        language: string;
        status: import("@prisma/client").$Enums.ArticleStatus;
        sourceId: string;
        title: string;
        canonicalUrl: string;
        originalUrl: string;
        titleBn: string | null;
        author: string | null;
        summaryBn: string | null;
        content: string | null;
        imageUrl: string | null;
        publishedAt: Date | null;
        ingestedAt: Date;
        nationalScore: number;
        freshnessScore: number;
        qualityScore: number;
        isDuplicate: boolean;
        duplicateOfId: string | null;
        processingError: string | null;
        modelVersion: string | null;
    }>;
    saveArticle(userId: string, articleId: string): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        articleId: string;
    }>;
    unsaveArticle(userId: string, articleId: string): Promise<{
        message: string;
    }>;
    getSavedArticles(userId: string, page?: number, limit?: number): Promise<{
        data: ({
            source: {
                name: string;
                id: string;
                domain: string;
            };
            topics: {
                topic: string;
            }[];
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            summary: string | null;
            language: string;
            status: import("@prisma/client").$Enums.ArticleStatus;
            sourceId: string;
            title: string;
            canonicalUrl: string;
            originalUrl: string;
            titleBn: string | null;
            author: string | null;
            summaryBn: string | null;
            content: string | null;
            imageUrl: string | null;
            publishedAt: Date | null;
            ingestedAt: Date;
            nationalScore: number;
            freshnessScore: number;
            qualityScore: number;
            isDuplicate: boolean;
            duplicateOfId: string | null;
            processingError: string | null;
            modelVersion: string | null;
        })[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    addFeedback(userId: string, articleId: string, type: string): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        articleId: string;
        type: import("@prisma/client").$Enums.FeedbackType;
    }>;
    recordReading(userId: string, articleId: string, durationSecs?: number): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        articleId: string;
        durationSecs: number | null;
    }>;
}
