import { IngestionService } from './ingestion.service.js';
export declare class IngestionController {
    private readonly ingestionService;
    constructor(ingestionService: IngestionService);
    triggerIngestion(): Promise<{
        success: boolean;
        sourcesChecked: number;
        newArticlesIngested: number;
        totalArticles: number;
        alreadyRunning?: boolean;
    }>;
    reanalyzeArticle(articleId: string): Promise<{
        success: boolean;
        articleId: string;
        modelVersion: string | undefined;
        dossier: import("../ai/ai.service.js").IntelligenceDossier;
    }>;
}
