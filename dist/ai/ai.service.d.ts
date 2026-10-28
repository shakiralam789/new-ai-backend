import { ConfigService } from '@nestjs/config';
export interface IntelligenceDossier {
    whatHappened: string;
    whyItHappened: string;
    bdImplications: string;
    careerBusinessImpact: string;
    whatHappensNext: string;
    indicatorsToWatch: string[];
    topics?: string[];
    confidenceLevel: 'high' | 'medium' | 'low';
    sentiment?: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
    modelVersion?: string;
}
export declare class AiService {
    private readonly config;
    private readonly logger;
    private genAI;
    private readonly candidateModels;
    constructor(config: ConfigService);
    private initGemini;
    isAvailable(): boolean;
    generateIntelligence(title: string, summary: string, sourceName: string): Promise<IntelligenceDossier | null>;
    expandFullArticle(title: string, summary: string, sourceName: string, language?: string): Promise<string | null>;
}
