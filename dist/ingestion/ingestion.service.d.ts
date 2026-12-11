import { OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService, IntelligenceDossier } from '../ai/ai.service.js';
export declare class IngestionService implements OnModuleInit {
    private readonly prisma;
    private readonly aiService;
    private readonly logger;
    private isIngesting;
    private parser;
    constructor(prisma: PrismaService, aiService: AiService);
    onModuleInit(): Promise<void>;
    private cleanHtml;
    private toAnalysisData;
    private dynamicTopicRules;
    private lastRulesFetch;
    clearRulesCache(): void;
    getTopicRules(force?: boolean): Promise<{
        slug: string;
        keywords: string[];
        negativeKeywords: string[];
    }[]>;
    classifyTopics(text: string, rules?: {
        slug: string;
        keywords: string[];
        negativeKeywords: string[];
    }[]): {
        topic: string;
        confidence: number;
    }[];
    reclassifyArticles(limit?: number): Promise<{
        success: boolean;
        articlesProcessed: number;
        activeRulesCount: number;
    }>;
    private extractEntities;
    private isValidNewsCoverImage;
    private fetchRealCoverImage;
    backfillMissingImages(): Promise<void>;
    ingestAllSources(): Promise<{
        success: boolean;
        sourcesChecked: number;
        newArticlesIngested: number;
        totalArticles: number;
        alreadyRunning?: boolean;
    }>;
    private runIngestion;
    reanalyzeArticleWithAi(articleId: string): Promise<{
        success: boolean;
        articleId: string;
        modelVersion: string | undefined;
        dossier: IntelligenceDossier;
    }>;
}
export declare function withoutLinks(text: string): string;
