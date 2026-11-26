import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto, LoginDto } from './dto/index.js';
export declare class AuthService {
    private readonly prisma;
    private readonly jwtService;
    constructor(prisma: PrismaService, jwtService: JwtService);
    register(dto: RegisterDto): Promise<{
        user: {
            name: string | null;
            email: string;
            id: string;
            role: import("@prisma/client").$Enums.UserRole;
            onboardingDone: boolean;
            createdAt: Date;
        };
        token: string;
    }>;
    login(dto: LoginDto): Promise<{
        user: {
            id: string;
            email: string;
            name: string | null;
            role: import("@prisma/client").$Enums.UserRole;
            onboardingDone: boolean;
        };
        token: string;
    }>;
    getMe(userId: string): Promise<{
        user: {
            name: string | null;
            email: string;
            id: string;
            role: import("@prisma/client").$Enums.UserRole;
            onboardingDone: boolean;
            createdAt: Date;
            profile: {
                id: string;
                profession: string | null;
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
        };
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        onboardingDone: boolean;
        createdAt: Date;
        profile: {
            id: string;
            profession: string | null;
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
    }>;
    validateUser(userId: string): Promise<{
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        isActive: boolean;
    } | null>;
    private generateToken;
}
