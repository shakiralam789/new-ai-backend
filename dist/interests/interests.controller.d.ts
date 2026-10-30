import { InterestsService } from './interests.service.js';
import { IngestionService } from '../ingestion/ingestion.service.js';
export declare class InterestsController {
    private readonly interestsService;
    private readonly ingestionService;
    constructor(interestsService: InterestsService, ingestionService: IngestionService);
    getCategories(): Promise<{
        description: string | null;
        id: string;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
        isActive: boolean;
    }[]>;
    getAdminCategories(): Promise<{
        subscriberCount: number;
        articleCount: number;
        _count: {
            userInterests: number;
        };
        description: string | null;
        id: string;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
        isActive: boolean;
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
        description: string | null;
        id: string;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
        isActive: boolean;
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
        description: string | null;
        id: string;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
        isActive: boolean;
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
            description: string | null;
            id: string;
            slug: string;
            nameEn: string;
            nameBn: string;
            icon: string | null;
            keywords: string[];
            negativeKeywords: string[];
            sortOrder: number;
            isActive: boolean;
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
            description: string | null;
            id: string;
            slug: string;
            nameEn: string;
            nameBn: string;
            icon: string | null;
            keywords: string[];
            negativeKeywords: string[];
            sortOrder: number;
            isActive: boolean;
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
