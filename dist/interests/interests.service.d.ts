import { OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
export declare class InterestsService implements OnModuleInit {
    private readonly prisma;
    private readonly logger;
    private seedingPromise;
    constructor(prisma: PrismaService);
    onModuleInit(): Promise<void>;
    seedInitialIfNeeded(): Promise<void>;
    getAllCategories(): Promise<{
        id: string;
        isActive: boolean;
        slug: string;
        description: string | null;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
    }[]>;
    getAllAdminCategories(): Promise<{
        subscriberCount: number;
        articleCount: number;
        _count: {
            userInterests: number;
        };
        id: string;
        isActive: boolean;
        slug: string;
        description: string | null;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
    }[]>;
    createCategory(data: {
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
        slug: string;
        description: string | null;
        nameEn: string;
        nameBn: string;
        icon: string | null;
        keywords: string[];
        negativeKeywords: string[];
        sortOrder: number;
    }>;
    updateCategory(id: string, data: {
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
        slug: string;
        description: string | null;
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
    getUserInterests(userId: string): Promise<({
        category: {
            id: string;
            isActive: boolean;
            slug: string;
            description: string | null;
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
    setUserInterests(userId: string, categoryIds: string[]): Promise<({
        category: {
            id: string;
            isActive: boolean;
            slug: string;
            description: string | null;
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
    resetUserInterests(userId: string): Promise<{
        message: string;
    }>;
    private initializeInterestScores;
}
