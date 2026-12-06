import { IngestionMethod, SourceCategory } from '@prisma/client';
export interface DefaultNewsSource {
    name: string;
    domain: string;
    country: string;
    language: string;
    category: SourceCategory;
    topicCoverage: string[];
    reliabilityRating: number;
    reliabilityNotes: string;
    ingestionMethod: IngestionMethod;
    feedUrl?: string | null;
    isEnabled: boolean;
    fetchIntervalMins: number;
    accessNotes?: string | null;
}
export declare const DEFAULT_NEWS_SOURCES: DefaultNewsSource[];
