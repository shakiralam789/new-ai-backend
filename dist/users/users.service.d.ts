import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
export declare class UsersService {
    private readonly prisma;
    private readonly jwtService;
    constructor(prisma: PrismaService, jwtService: JwtService);
    changePassword(userId: string, currentPass: string, newPass: string): Promise<{
        message: string;
        token: string;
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
    updatePreferences(userId: string, data: Partial<{
        preferredLanguage: 'ENGLISH' | 'BANGLA' | 'MIXED';
        analysisDepth: 'BRIEF' | 'STANDARD' | 'DEEP';
        notificationFrequency: string;
        geographicCoverage: string[];
        quietHoursStart: string;
        quietHoursEnd: string;
        darkMode: boolean;
    }>): Promise<{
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
    getProfile(userId: string): Promise<{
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
    updateProfile(userId: string, data: Partial<{
        name?: string;
        profession?: string;
        industry?: string;
        company?: string;
        location?: string;
        bio?: string;
        avatarUrl?: string | null;
        coverUrl?: string | null;
    }>): Promise<{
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
    saveUserImage(userId: string, dataUrl: string, type: 'avatar' | 'cover'): Promise<{
        success: boolean;
        url: string;
        type: "avatar" | "cover";
    }>;
    getPublicProfile(userId: string): Promise<{
        id: string;
        name: string | null;
        createdAt: Date;
        profile: {
            profession: string | null;
            industry: string | null;
            company: string | null;
            location: string | null;
            bio: string | null;
            avatarUrl: string | null;
            coverUrl: string | null;
        } | null;
        interestCategories: {
            id: string;
            slug: string;
            nameEn: string;
            nameBn: string;
            icon: string | null;
        }[];
    }>;
    getUserProfile(userId: string): Promise<{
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
    findAllUsers(query: {
        search?: string;
        role?: string;
        limit?: number;
        offset?: number;
    }): Promise<{
        users: {
            avatarUrl: string | null;
            pendingInvitation: {
                customRole: {
                    name: string;
                    id: string;
                } | null;
                id: string;
            };
            interestCategories: {
                id: string;
                slug: string;
                nameEn: string;
                nameBn: string;
                icon: string | null;
            }[];
            customRole: {
                name: string;
                id: string;
                slug: string;
            } | null;
            name: string | null;
            email: string;
            id: string;
            role: import("@prisma/client").$Enums.UserRole;
            customRoleId: string | null;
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
            teamInvitationsReceived: {
                customRole: {
                    name: string;
                    id: string;
                } | null;
                id: string;
            }[];
            _count: {
                interests: number;
                savedArticles: number;
                readingEvents: number;
            };
        }[];
        stats: {
            total: number;
            superAdminCount: number;
            adminTeamCount: number;
            readerCount: number;
            editorCount: number;
        };
        total: number;
        limit: number;
        offset: number;
    }>;
    updateUserRole(userId: string, role: UserRole): Promise<{
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
    }>;
    updateUserStatus(userId: string, isActive: boolean): Promise<{
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
    }>;
}
