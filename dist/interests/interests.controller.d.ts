import { InterestsService } from './interests.service.js';
import { IngestionService } from '../ingestion/ingestion.service.js';
export declare class InterestsController {
    private readonly interestsService;
    private readonly ingestionService;
    constructor(interestsService: InterestsService, ingestionService: IngestionService);
    getCategories(): Promise<{
        id: string;
        isActive: boolean;
        description: string | null;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
    }[]>;
    getAdminCategories(): Promise<{
        subscriberCount: number;
        articleCount: number;
        _count: {
            userInterests: number;
        };
        id: string;
        isActive: boolean;
        description: string | null;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
    }[]>;
    createCategory(body: {
        nameEn: string;
        nameBn?: string;
        slug?: string;
        icon?: string;
        description?: string;
        keywords?: string[];
        negativeKeywords?: string[];
        sortOrder?: number;
        isActive?: boolean;
    }): Promise<{
        id: string;
        isActive: boolean;
        description: string | null;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
    }>;
    updateCategory(id: string, body: {
        nameEn?: string;
        nameBn?: string;
        slug?: string;
        icon?: string;
        description?: string;
        keywords?: string[];
        negativeKeywords?: string[];
        sortOrder?: number;
        isActive?: boolean;
    }): Promise<{
        id: string;
        isActive: boolean;
        description: string | null;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
    }>;
    deleteCategory(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    reclassifyArticles(): Promise<{
        success: boolean;
        articlesProcessed: number;
        activeRulesCount: number;
    }>;
    getMyInterests(userId: string): Promise<({
        category: {
            id: string;
            isActive: boolean;
            description: string | null;
            slug: string;
            nameEn: string;
            nameBn: string;
            icon: string | null;
            keywords: string[];
            negativeKeywords: string[];
            sortOrder: number;
        };
    } & {
        id: string;
        createdAt: Date;
        userId: string;
        categoryId: string;
    })[]>;
    setMyInterests(userId: string, body: {
        categoryIds: string[];
    }): Promise<({
        category: {
            id: string;
            isActive: boolean;
            description: string | null;
            slug: string;
            nameEn: string;
            nameBn: string;
            icon: string | null;
            keywords: string[];
            negativeKeywords: string[];
            sortOrder: number;
        };
    } & {
        id: string;
        createdAt: Date;
        userId: string;
        categoryId: string;
    })[]>;
    resetMyInterests(userId: string): Promise<{
        message: string;
    }>;
}
