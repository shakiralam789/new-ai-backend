import { OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';
export declare class IngestionService implements OnModuleInit {
    private readonly prisma;
    private readonly aiService;
    private readonly logger;
    private parser;
    constructor(prisma: PrismaService, aiService: AiService);
    onModuleInit(): Promise<void>;
    private cleanHtml;
    private generateIntelligenceDossier;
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
    }>;
    reanalyzeArticleWithAi(articleId: string): Promise<{
        success: boolean;
        articleId: string;
        modelVersion: any;
        dossier: {
            whatHappened: string;
            whyItHappened: string;
            bdImplications: string;
            careerBusinessImpact: string;
            whatHappensNext: string;
            indicatorsToWatch: string[];
            confidenceLevel: string;
        };
    }>;
}
