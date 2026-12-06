export interface DefaultInterestCategory {
    slug: string;
    nameEn: string;
    nameBn: string;
    description?: string | null;
    icon: string;
    keywords: string[];
    negativeKeywords: string[];
    sortOrder: number;
    isActive: boolean;
}
export declare const DEFAULT_INTEREST_CATEGORIES: DefaultInterestCategory[];
