var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var AuthService_1;
import { Injectable, ConflictException, UnauthorizedException, BadRequestException, Logger, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomInt, timingSafeEqual } from 'crypto';
import { signUserToken } from './jwt-config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
const SALT_ROUNDS = 12;
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
function generateOtp() {
    return randomInt(100000, 1000000).toString();
}
function otpMatches(expected, given) {
    const a = Buffer.from(expected);
    const b = Buffer.from(given);
    return a.length === b.length && timingSafeEqual(a, b);
}
let AuthService = AuthService_1 = class AuthService {
    prisma;
    jwtService;
    mailService;
    configService;
    logger = new Logger(AuthService_1.name);
    constructor(prisma, jwtService, mailService, configService) {
        this.prisma = prisma;
        this.jwtService = jwtService;
        this.mailService = mailService;
        this.configService = configService;
    }
    async onModuleInit() {
        await this.ensureSuperadmin();
    }
    async ensureSuperadmin() {
        const adminEmail = this.configService.get('SUPERADMIN_EMAIL')?.toLowerCase().trim();
        const adminPassword = this.configService.get('SUPERADMIN_PASSWORD');
        const adminName = this.configService.get('SUPERADMIN_NAME') || 'Super Admin';
        const resetPassword = this.configService.get('SUPERADMIN_RESET_PASSWORD') === 'true';
        if (!adminEmail) {
            this.logger.warn('SUPERADMIN_EMAIL is not set; skipping Superadmin bootstrap.');
            return;
        }
        try {
            const existingUser = await this.prisma.user.findUnique({
                where: { email: adminEmail },
            });
            const needsPassword = !existingUser || resetPassword;
            const passwordProblem = needsPassword ? this.superadminPasswordProblem(adminPassword) : null;
            if (passwordProblem) {
                this.logger.error(`[Superadmin Bootstrap] ${passwordProblem} Superadmin password was not set.`);
                if (!existingUser)
                    return;
            }
            const passwordOk = needsPassword && !passwordProblem;
            if (!existingUser) {
                await this.prisma.user.create({
                    data: {
                        email: adminEmail,
                        passwordHash: await bcrypt.hash(adminPassword, SALT_ROUNDS),
                        name: adminName,
                        role: 'SUPER_ADMIN',
                        isActive: true,
                        onboardingDone: true,
                        profile: { create: {} },
                        preferences: { create: {} },
                    },
                });
                this.logger.log(`👑 [Superadmin Bootstrap] Created initial Superadmin account: ${adminEmail}`);
                return;
            }
            await this.prisma.user.update({
                where: { email: adminEmail },
                data: {
                    name: existingUser.name || adminName,
                    role: 'SUPER_ADMIN',
                    isActive: true,
                    ...(resetPassword && passwordOk
                        ? {
                            passwordHash: await bcrypt.hash(adminPassword, SALT_ROUNDS),
                            tokenVersion: { increment: 1 },
                        }
                        : {}),
                },
            });
            if (resetPassword && passwordOk) {
                this.logger.warn(`👑 [Superadmin Bootstrap] Password for ${adminEmail} was reset from the environment. ` +
                    'Set SUPERADMIN_RESET_PASSWORD=false (or remove it) so it is not reset on every start.');
            }
        }
        catch (err) {
            this.logger.warn(`Failed to bootstrap superadmin from env: ${err.message}`);
        }
    }
    superadminPasswordProblem(password) {
        if (!password)
            return 'SUPERADMIN_PASSWORD is not set.';
        const isProd = this.configService.get('NODE_ENV') === 'production';
        const knownDefaults = ['admin123456', 'change-me-to-a-strong-password'];
        if (isProd && (password.length < 12 || knownDefaults.includes(password))) {
            return 'SUPERADMIN_PASSWORD must be at least 12 characters and not a default value in production.';
        }
        return null;
    }
    async register(dto) {
        const existing = await this.prisma.user.findUnique({
            where: { email: dto.email.toLowerCase() },
        });
        if (existing) {
            throw new ConflictException('Email already registered');
        }
        const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
        const user = await this.prisma.user.create({
            data: {
                email: dto.email.toLowerCase(),
                passwordHash,
                name: dto.name,
                preferences: {
                    create: {},
                },
                profile: {
                    create: {},
                },
            },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                onboardingDone: true,
                createdAt: true,
            },
        });
        const token = await this.generateToken({ ...user, tokenVersion: 0 });
        return { user, token };
    }
    async requestSignupOtp(dto) {
        const email = dto.email.toLowerCase().trim();
        const existing = await this.prisma.user.findUnique({
            where: { email },
        });
        if (existing) {
            throw new ConflictException('An account with this email already exists');
        }
        const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
        const otp = generateOtp();
        await this.prisma.otpVerification.updateMany({
            where: { email, type: 'SIGNUP', isUsed: false },
            data: { isUsed: true },
        });
        await this.prisma.otpVerification.create({
            data: {
                email,
                otp,
                type: 'SIGNUP',
                metadata: {
                    name: dto.name.trim(),
                    passwordHash,
                },
                expiresAt: new Date(Date.now() + OTP_TTL_MS),
            },
        });
        await this.mailService.sendOtpEmail(email, otp, 'SIGNUP');
        return {
            message: 'Verification code sent to your email',
            email,
        };
    }
    async verifySignupOtp(dto) {
        const email = dto.email.toLowerCase().trim();
        const otpRecord = await this.consumeOtp(email, 'SIGNUP', dto.otp, 'Invalid or expired verification code');
        const existingUser = await this.prisma.user.findUnique({
            where: { email },
        });
        if (existingUser) {
            throw new ConflictException('Email is already registered');
        }
        const metadata = otpRecord.metadata;
        if (!metadata || !metadata.passwordHash) {
            throw new BadRequestException('Registration session expired. Please register again.');
        }
        const user = await this.prisma.user.create({
            data: {
                email,
                name: metadata.name || 'User',
                passwordHash: metadata.passwordHash,
                onboardingDone: true,
                preferences: {
                    create: {},
                },
                profile: {
                    create: {},
                },
            },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                onboardingDone: true,
                createdAt: true,
            },
        });
        const token = await this.generateToken({ ...user, tokenVersion: 0 });
        return {
            user,
            token,
            message: 'Account verified and registered successfully',
        };
    }
    async requestForgotPasswordOtp(dto) {
        const email = dto.email.toLowerCase().trim();
        const genericResponse = {
            message: 'If an account exists for this email, a password reset code has been sent',
            email,
        };
        const user = await this.prisma.user.findUnique({
            where: { email },
        });
        if (!user || !user.isActive) {
            return genericResponse;
        }
        const otp = generateOtp();
        await this.prisma.otpVerification.updateMany({
            where: { email, type: 'FORGOT_PASSWORD', isUsed: false },
            data: { isUsed: true },
        });
        await this.prisma.otpVerification.create({
            data: {
                email,
                otp,
                type: 'FORGOT_PASSWORD',
                expiresAt: new Date(Date.now() + OTP_TTL_MS),
            },
        });
        await this.mailService.sendOtpEmail(email, otp, 'FORGOT_PASSWORD');
        return genericResponse;
    }
    async resetPasswordWithOtp(dto) {
        const email = dto.email.toLowerCase().trim();
        await this.consumeOtp(email, 'FORGOT_PASSWORD', dto.otp, 'Invalid or expired password reset code');
        const user = await this.prisma.user.findUnique({
            where: { email },
        });
        if (!user || !user.isActive) {
            throw new BadRequestException('Invalid or expired password reset code');
        }
        const passwordHash = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);
        await this.prisma.user.update({
            where: { email },
            data: { passwordHash, tokenVersion: { increment: 1 } },
        });
        return {
            message: 'Password has been reset successfully. You can now log in with your new password.',
        };
    }
    async consumeOtp(email, type, submitted, errorMessage) {
        const otpRecord = await this.prisma.otpVerification.findFirst({
            where: { email, type, isUsed: false, expiresAt: { gt: new Date() } },
            orderBy: { createdAt: 'desc' },
        });
        if (!otpRecord || otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
            throw new BadRequestException(errorMessage);
        }
        if (!otpMatches(otpRecord.otp, submitted.trim())) {
            const attempts = otpRecord.attempts + 1;
            await this.prisma.otpVerification.update({
                where: { id: otpRecord.id },
                data: { attempts, isUsed: attempts >= MAX_OTP_ATTEMPTS },
            });
            throw new BadRequestException(attempts >= MAX_OTP_ATTEMPTS ? 'Too many incorrect attempts. Please request a new code.' : errorMessage);
        }
        const claimed = await this.prisma.otpVerification.updateMany({
            where: { id: otpRecord.id, isUsed: false },
            data: { isUsed: true },
        });
        if (claimed.count !== 1) {
            throw new BadRequestException(errorMessage);
        }
        return otpRecord;
    }
    async login(dto) {
        const user = await this.prisma.user.findUnique({
            where: { email: dto.email.toLowerCase() },
        });
        if (!user || !user.isActive) {
            throw new UnauthorizedException('Invalid credentials');
        }
        const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!passwordValid) {
            throw new UnauthorizedException('Invalid credentials');
        }
        const token = await this.generateToken(user);
        return {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                customRoleId: user.customRoleId,
                onboardingDone: user.onboardingDone,
            },
            token,
        };
    }
    async getMe(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                customRoleId: true,
                customRole: true,
                onboardingDone: true,
                createdAt: true,
                profile: true,
                preferences: true,
            },
        });
        if (!user) {
            throw new UnauthorizedException('User not found');
        }
        return {
            ...user,
            user,
        };
    }
    async validateUser(userId, tokenVersion) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                role: true,
                isActive: true,
                tokenVersion: true,
                customRoleId: true,
                customRole: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                        permissions: true,
                    },
                },
            },
        });
        if (!user || !user.isActive || user.tokenVersion !== tokenVersion) {
            return null;
        }
        const { tokenVersion: _tokenVersion, ...requestUser } = user;
        return requestUser;
    }
    generateToken(user) {
        return signUserToken(this.jwtService, user);
    }
};
AuthService = AuthService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        JwtService,
        MailService,
        ConfigService])
], AuthService);
export { AuthService };
//# sourceMappingURL=auth.service.js.map