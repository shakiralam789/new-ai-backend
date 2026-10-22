import { PrismaService } from '../prisma/prisma.service.js';
export declare class UsersService {
    private readonly prisma;
    constructor(prisma: PrismaService);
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
        id: string;
        profession: string | null;
        industry: string | null;
        company: string | null;
        location: string | null;
        bio: string | null;
        userId: string;
    } | null>;
    updateProfile(userId: string, data: Partial<{
        profession: string;
        industry: string;
        company: string;
        location: string;
        bio: string;
    }>): Promise<{
        id: string;
        profession: string | null;
        industry: string | null;
        company: string | null;
        location: string | null;
        bio: string | null;
        userId: string;
    }>;
}
