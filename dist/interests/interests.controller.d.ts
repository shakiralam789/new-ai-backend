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
