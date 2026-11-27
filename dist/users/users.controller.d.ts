import { UsersService } from './users.service.js';
import { UserRole } from '@prisma/client';
import { ChangePasswordDto } from './dto/change-password.dto.js';
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    getMyProfile(userId: string): Promise<{
        interestCategories: {
            id: string;
            slug: string;
            nameEn: string;
            nameBn: string;
            icon: string | null;
        }[];
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
        onboardingDone: boolean;
        createdAt: Date;
        profile: {
            profession: string | null;
            id: string;
            industry: string | null;
            company: string | null;
            location: string | null;
            bio: string | null;
            avatarUrl: string | null;
            coverUrl: string | null;
            userId: string;
        } | null;
        preferences: {
            id: string;
            preferredLanguage: import("@prisma/client").$Enums.PreferredLanguage;
            analysisDepth: import("@prisma/client").$Enums.AnalysisDepth;
            notificationFrequency: string;
            geographicCoverage: string[];
            quietHoursStart: string | null;
            quietHoursEnd: string | null;
            darkMode: boolean;
            userId: string;
        } | null;
        interests: ({
            category: {
                id: string;
                slug: string;
                nameEn: string;
                nameBn: string;
                icon: string | null;
            };
        } & {
            id: string;
            createdAt: Date;
            userId: string;
            categoryId: string;
        })[];
        _count: {
            interests: number;
            feedback: number;
            savedArticles: number;
            readingEvents: number;
        };
    }>;
    updateMyProfile(userId: string, body: {
        name?: string;
        profession?: string;
        industry?: string;
        company?: string;
        location?: string;
        bio?: string;
        avatarUrl?: string | null;
        coverUrl?: string | null;
    }): Promise<{
        profession: string | null;
        id: string;
        industry: string | null;
        company: string | null;
        location: string | null;
        bio: string | null;
        avatarUrl: string | null;
        coverUrl: string | null;
        userId: string;
    }>;
    uploadMyImage(userId: string, body: {
        dataUrl: string;
        type: 'avatar' | 'cover';
    }): Promise<{
        success: boolean;
        url: string;
        type: "avatar" | "cover";
    }>;
    changePassword(userId: string, body: ChangePasswordDto): Promise<{
        message: string;
    }>;
    getPreferences(userId: string): Promise<{
        id: string;
        preferredLanguage: import("@prisma/client").$Enums.PreferredLanguage;
        analysisDepth: import("@prisma/client").$Enums.AnalysisDepth;
        notificationFrequency: string;
        geographicCoverage: string[];
        quietHoursStart: string | null;
        quietHoursEnd: string | null;
        darkMode: boolean;
        userId: string;
    }>;
    updatePreferences(userId: string, body: Record<string, unknown>): Promise<{
        id: string;
        preferredLanguage: import("@prisma/client").$Enums.PreferredLanguage;
        analysisDepth: import("@prisma/client").$Enums.AnalysisDepth;
        notificationFrequency: string;
        geographicCoverage: string[];
        quietHoursStart: string | null;
        quietHoursEnd: string | null;
        darkMode: boolean;
        userId: string;
    }>;
    getUserProfile(id: string): Promise<{
        interestCategories: {
            id: string;
            slug: string;
            nameEn: string;
            nameBn: string;
            icon: string | null;
        }[];
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
        onboardingDone: boolean;
        createdAt: Date;
        profile: {
            profession: string | null;
            id: string;
            industry: string | null;
            company: string | null;
            location: string | null;
            bio: string | null;
            avatarUrl: string | null;
            coverUrl: string | null;
            userId: string;
        } | null;
        preferences: {
            id: string;
            preferredLanguage: import("@prisma/client").$Enums.PreferredLanguage;
            analysisDepth: import("@prisma/client").$Enums.AnalysisDepth;
            notificationFrequency: string;
            geographicCoverage: string[];
            quietHoursStart: string | null;
            quietHoursEnd: string | null;
            darkMode: boolean;
            userId: string;
        } | null;
        interests: ({
            category: {
                id: string;
                slug: string;
                nameEn: string;
                nameBn: string;
                icon: string | null;
            };
        } & {
            id: string;
            createdAt: Date;
            userId: string;
            categoryId: string;
        })[];
        _count: {
            interests: number;
            feedback: number;
            savedArticles: number;
            readingEvents: number;
        };
    }>;
    getAdminUsers(search?: string, role?: string, limit?: number, offset?: number): Promise<{
        users: {
            interestCategories: {
                id: string;
                slug: string;
                nameEn: string;
                nameBn: string;
                icon: string | null;
            }[];
            name: string | null;
            email: string;
            id: string;
            role: import("@prisma/client").$Enums.UserRole;
            isActive: boolean;
            onboardingDone: boolean;
            createdAt: Date;
            updatedAt: Date;
            profile: {
                profession: string | null;
                id: string;
                industry: string | null;
                company: string | null;
                location: string | null;
                bio: string | null;
                avatarUrl: string | null;
                coverUrl: string | null;
                userId: string;
            } | null;
            interests: ({
                category: {
                    id: string;
                    slug: string;
                    nameEn: string;
                    nameBn: string;
                    icon: string | null;
                };
            } & {
                id: string;
                createdAt: Date;
                userId: string;
                categoryId: string;
            })[];
            _count: {
                interests: number;
                savedArticles: number;
                readingEvents: number;
            };
        }[];
        total: number;
        limit: number;
        offset: number;
    }>;
    getAdminUserById(id: string): Promise<{
        interestCategories: {
            id: string;
            slug: string;
            nameEn: string;
            nameBn: string;
            icon: string | null;
        }[];
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
        onboardingDone: boolean;
        createdAt: Date;
        profile: {
            profession: string | null;
            id: string;
            industry: string | null;
            company: string | null;
            location: string | null;
            bio: string | null;
            avatarUrl: string | null;
            coverUrl: string | null;
            userId: string;
        } | null;
        preferences: {
            id: string;
            preferredLanguage: import("@prisma/client").$Enums.PreferredLanguage;
            analysisDepth: import("@prisma/client").$Enums.AnalysisDepth;
            notificationFrequency: string;
            geographicCoverage: string[];
            quietHoursStart: string | null;
            quietHoursEnd: string | null;
            darkMode: boolean;
            userId: string;
        } | null;
        interests: ({
            category: {
                id: string;
                slug: string;
                nameEn: string;
                nameBn: string;
                icon: string | null;
            };
        } & {
            id: string;
            createdAt: Date;
            userId: string;
            categoryId: string;
        })[];
        _count: {
            interests: number;
            feedback: number;
            savedArticles: number;
            readingEvents: number;
        };
    }>;
    updateRole(id: string, role: UserRole): Promise<{
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
    }>;
    updateStatus(id: string, isActive: boolean): Promise<{
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
    }>;
}
