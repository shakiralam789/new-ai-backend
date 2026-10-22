import { InterestsService } from './interests.service.js';
export declare class InterestsController {
    private readonly interestsService;
    constructor(interestsService: InterestsService);
    getCategories(): Promise<{
        id: string;
        isActive: boolean;
        description: string | null;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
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
        sortOrder: number;
    }[]>;
    createCategory(body: {
        nameEn: string;
        nameBn?: string;
        slug?: string;
        icon?: string;
        description?: string;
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
        sortOrder: number;
    }>;
    updateCategory(id: string, body: {
        nameEn?: string;
        nameBn?: string;
        slug?: string;
        icon?: string;
        description?: string;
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
        sortOrder: number;
    }>;
    deleteCategory(id: string): Promise<{
        success: boolean;
        message: string;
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
