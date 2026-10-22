import { IngestionService } from './ingestion.service.js';
export declare class IngestionController {
    private readonly ingestionService;
    constructor(ingestionService: IngestionService);
    triggerIngestion(): Promise<{
        success: boolean;
        sourcesChecked: number;
        newArticlesIngested: number;
        totalArticles: number;
    }>;
}
