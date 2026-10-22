import { UsersService } from './users.service.js';
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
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
    getProfile(userId: string): Promise<{
        id: string;
        profession: string | null;
        industry: string | null;
        company: string | null;
        location: string | null;
        bio: string | null;
        userId: string;
    } | null>;
    updateProfile(userId: string, body: Record<string, unknown>): Promise<{
        id: string;
        profession: string | null;
        industry: string | null;
        company: string | null;
        location: string | null;
        bio: string | null;
        userId: string;
    }>;
}
