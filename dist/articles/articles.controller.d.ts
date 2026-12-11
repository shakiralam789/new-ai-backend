import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { ArticlesService } from './articles.service.js';
import { ArticleSpeechService } from './article-speech.service.js';
import { SpeechTicketService } from './speech-ticket.service.js';
import { ArticleFeedbackDto, ArticleSpeechPlanQueryDto, ArticleSpeechQueryDto, ChatWithArticleDto, RecordReadDto, TranslateArticleDto } from './dto/articles.dto.js';
export declare class ArticlesController {
    private readonly articlesService;
    private readonly speechService;
    private readonly speechTickets;
    constructor(articlesService: ArticlesService, speechService: ArticleSpeechService, speechTickets: SpeechTicketService);
    findAll(page?: string, limit?: string, topic?: string, sourceId?: string, search?: string, lang?: string, date?: string): Promise<{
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
        source: {
            id: string;
            name: string;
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
            modelVersion: string | null;
            createdAt: Date;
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
        content: string | null;
        summary: string | null;
        id: string;
        sourceId: string;
        canonicalUrl: string;
        originalUrl: string;
        title: string;
        titleBn: string | null;
        titleEn: string | null;
        author: string | null;
        summaryBn: string | null;
        summaryEn: string | null;
        contentBn: string | null;
        contentEn: string | null;
        strategicQuestionsBn: import("@prisma/client/runtime/client").JsonValue | null;
        strategicQuestionsEn: import("@prisma/client/runtime/client").JsonValue | null;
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
        modelVersion: string | null;
        createdAt: Date;
        updatedAt: Date;
    }>;
    translateArticle(id: string, body: TranslateArticleDto, userId?: string): Promise<{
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
        articleId: string;
        userId: string;
    }>;
    unsave(userId: string, articleId: string): Promise<{
        message: string;
    }>;
    feedback(userId: string, articleId: string, body: ArticleFeedbackDto): Promise<{
        type: import("@prisma/client").$Enums.FeedbackType;
        id: string;
        createdAt: Date;
        articleId: string;
        userId: string;
    }>;
    recordRead(userId: string, articleId: string, body: RecordReadDto): Promise<{
        durationSecs: number | null;
        id: string;
        createdAt: Date;
        articleId: string;
        userId: string;
    }>;
    getSpeechPlan(id: string, query: ArticleSpeechPlanQueryDto, userId: string): Promise<{
        segments: import("./article-speech.service.js").SpeechSegment[];
        version: string;
        ticket: string;
    }>;
    getSpeechSegmentTiming(id: string, segment: number, query: ArticleSpeechQueryDto, res: Response): Promise<import("./speech-align.js").SegmentTiming>;
    getSpeechSegment(id: string, segment: number, query: ArticleSpeechQueryDto, res: Response): Promise<StreamableFile>;
    getStrategicQuestions(id: string, lang?: string): Promise<{
        questions: any;
        suggestedInquiries: any;
    }>;
    chatWithArticle(id: string, body: ChatWithArticleDto, userId?: string): Promise<{
        reply: string;
    }>;
}
