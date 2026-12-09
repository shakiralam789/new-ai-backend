import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { RegisterDto, LoginDto, RequestSignupOtpDto, VerifySignupOtpDto, RequestForgotPasswordOtpDto, ResetPasswordWithOtpDto } from './dto/index.js';
export declare class AuthService implements OnModuleInit {
    private readonly prisma;
    private readonly jwtService;
    private readonly mailService;
    private readonly configService;
    private readonly logger;
    constructor(prisma: PrismaService, jwtService: JwtService, mailService: MailService, configService: ConfigService);
    onModuleInit(): Promise<void>;
    ensureSuperadmin(): Promise<void>;
    private superadminPasswordProblem;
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
    requestSignupOtp(dto: RequestSignupOtpDto): Promise<{
        message: string;
        email: string;
    }>;
    verifySignupOtp(dto: VerifySignupOtpDto): Promise<{
        user: {
            name: string | null;
            email: string;
            id: string;
            role: import("@prisma/client").$Enums.UserRole;
            onboardingDone: boolean;
            createdAt: Date;
        };
        token: string;
        message: string;
    }>;
    requestForgotPasswordOtp(dto: RequestForgotPasswordOtpDto): Promise<{
        message: string;
        email: string;
    }>;
    resetPasswordWithOtp(dto: ResetPasswordWithOtpDto): Promise<{
        message: string;
    }>;
    private consumeOtp;
    login(dto: LoginDto): Promise<{
        user: {
            id: string;
            email: string;
            name: string | null;
            role: import("@prisma/client").$Enums.UserRole;
            customRoleId: string | null;
            onboardingDone: boolean;
        };
        token: string;
    }>;
    getMe(userId: string): Promise<{
        user: {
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
            name: string | null;
            email: string;
            id: string;
            role: import("@prisma/client").$Enums.UserRole;
            customRoleId: string | null;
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
        };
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
        name: string | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        customRoleId: string | null;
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
    }>;
    validateUser(userId: string, tokenVersion: number): Promise<{
        customRole: {
            name: string;
            id: string;
            slug: string;
            permissions: string[];
        } | null;
        email: string;
        id: string;
        role: import("@prisma/client").$Enums.UserRole;
        customRoleId: string | null;
        isActive: boolean;
    } | null>;
    generateToken(user: {
        id: string;
        email: string;
        role: string;
        tokenVersion: number;
    }): Promise<string>;
}
