import { SourcesService } from './sources.service.js';
export declare class PublicSourcesController {
    private readonly sourcesService;
    constructor(sourcesService: SourcesService);
    getPublicSources(): Promise<{
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: import("@prisma/client").$Enums.SourceCategory;
        isEnabled: boolean;
        domain: string;
        country: string;
        language: string;
        topicCoverage: string[];
        reliabilityRating: number;
        reliabilityNotes: string | null;
        ingestionMethod: import("@prisma/client").$Enums.IngestionMethod;
        feedUrl: string | null;
        apiEndpoint: string | null;
        fetchIntervalMins: number;
        lastFetchAt: Date | null;
        lastFetchError: string | null;
        accessNotes: string | null;
    }[]>;
}
