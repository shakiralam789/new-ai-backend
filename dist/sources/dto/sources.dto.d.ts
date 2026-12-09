import { SourceCategory } from '@prisma/client';
export declare class UpdateSourceDto {
    name?: string;
    domain?: string;
    feedUrl?: string;
    category?: SourceCategory;
    language?: string;
    reliabilityRating?: number;
    fetchIntervalMins?: number;
    isEnabled?: boolean;
}
export declare class CreateSourceDto {
    name: string;
    domain: string;
    feedUrl: string;
    category?: SourceCategory;
    language?: string;
    reliabilityRating?: number;
    fetchIntervalMins?: number;
    isEnabled?: boolean;
}
