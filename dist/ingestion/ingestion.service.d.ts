import { OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
export declare class IngestionService implements OnModuleInit {
    private readonly prisma;
    private readonly logger;
    private parser;
    constructor(prisma: PrismaService);
    onModuleInit(): Promise<void>;
    private cleanHtml;
    private generateIntelligenceDossier;
    private classifyTopics;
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
}
