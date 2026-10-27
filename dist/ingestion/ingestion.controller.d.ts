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
    reanalyzeArticle(articleId: string): Promise<{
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
