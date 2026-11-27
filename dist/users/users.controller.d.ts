import { UsersService } from './users.service.js';
import { PermissionsService } from '../permissions/permissions.service.js';
import { UserRole } from '@prisma/client';
import { ChangePasswordDto } from './dto/change-password.dto.js';
export declare class UsersController {
    private readonly usersService;
    private readonly permissionsService;
    constructor(usersService: UsersService, permissionsService: PermissionsService);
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
    getMyInvitations(userId: string, email: string): Promise<({
        customRole: {
            name: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            slug: string;
            description: string | null;
            permissions: string[];
            isSystem: boolean;
        } | null;
        invitedBy: {
            name: string | null;
            email: string;
        };
    } & {
        email: string;
        id: string;
        customRoleId: string | null;
        createdAt: Date;
        updatedAt: Date;
        expiresAt: Date;
        userId: string | null;
        status: import("@prisma/client").$Enums.InvitationStatus;
        invitedById: string;
        token: string;
        needsPasswordSetup: boolean;
    })[]>;
    acceptMyInvitation(userId: string, id: string): Promise<{
        message: string;
    }>;
    declineMyInvitation(userId: string, id: string): Promise<{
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
    updateRole(id: string, role: UserRole): Promise<void>;
    updateStatus(id: string, isActive: boolean): Promise<{
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
    }>;
}
