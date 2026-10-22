import { PrismaService } from '../prisma/prisma.service.js';
export declare class InterestsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getAllCategories(): Promise<{
        id: string;
        isActive: boolean;
        description: string | null;
        slug: string;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        sortOrder: number;
    }[]>;
    getUserInterests(userId: string): Promise<({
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
    setUserInterests(userId: string, categoryIds: string[]): Promise<({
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
    resetUserInterests(userId: string): Promise<{
        message: string;
    }>;
    private initializeInterestScores;
}
