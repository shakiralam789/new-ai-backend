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
import { Injectable, ConflictException, UnauthorizedException, NotFoundException, BadRequestException, Logger, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
const SALT_ROUNDS = 12;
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
        const adminEmail = (this.configService.get('SUPERADMIN_EMAIL') ||
            process.env.SUPERADMIN_EMAIL ||
            'admin@bir.local').toLowerCase().trim();
        const adminPassword = this.configService.get('SUPERADMIN_PASSWORD') ||
            process.env.SUPERADMIN_PASSWORD ||
            'admin123456';
        const adminName = this.configService.get('SUPERADMIN_NAME') ||
            process.env.SUPERADMIN_NAME ||
            'Super Admin';
        try {
            const existingUser = await this.prisma.user.findUnique({
                where: { email: adminEmail },
            });
            const passwordHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);
            if (!existingUser) {
                await this.prisma.user.create({
                    data: {
                        email: adminEmail,
                        passwordHash,
                        name: adminName,
                        role: 'SUPER_ADMIN',
                        isActive: true,
                        onboardingDone: true,
                        profile: { create: {} },
                        preferences: { create: {} },
                    },
                });
                this.logger.log(`👑 [Superadmin Bootstrap] Created initial Superadmin account: ${adminEmail}`);
            }
            else {
                await this.prisma.user.update({
                    where: { email: adminEmail },
                    data: {
                        name: existingUser.name || adminName,
                        role: 'SUPER_ADMIN',
                        passwordHash,
                        isActive: true,
                    },
                });
                this.logger.log(`👑 [Superadmin Bootstrap] Synchronized Superadmin account from env: ${adminEmail}`);
            }
        }
        catch (err) {
            this.logger.warn(`Failed to bootstrap superadmin from env: ${err.message}`);
        }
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
        const token = await this.generateToken(user.id, user.email, user.role);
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
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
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
                expiresAt: new Date(Date.now() + 10 * 60 * 1000),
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
        const otpRecord = await this.prisma.otpVerification.findFirst({
            where: {
                email,
                type: 'SIGNUP',
                isUsed: false,
                expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: 'desc' },
        });
        if (!otpRecord || otpRecord.otp !== dto.otp.trim()) {
            throw new BadRequestException('Invalid or expired verification code');
        }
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
        await this.prisma.otpVerification.update({
            where: { id: otpRecord.id },
            data: { isUsed: true },
        });
        const token = await this.generateToken(user.id, user.email, user.role);
        return {
            user,
            token,
            message: 'Account verified and registered successfully',
        };
    }
    async requestForgotPasswordOtp(dto) {
        const email = dto.email.toLowerCase().trim();
        const user = await this.prisma.user.findUnique({
            where: { email },
        });
        if (!user) {
            throw new NotFoundException('No account found with this email address');
        }
        if (!user.isActive) {
            throw new BadRequestException('Account is suspended. Please contact support.');
        }
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await this.prisma.otpVerification.updateMany({
            where: { email, type: 'FORGOT_PASSWORD', isUsed: false },
            data: { isUsed: true },
        });
        await this.prisma.otpVerification.create({
            data: {
                email,
                otp,
                type: 'FORGOT_PASSWORD',
                expiresAt: new Date(Date.now() + 10 * 60 * 1000),
            },
        });
        await this.mailService.sendOtpEmail(email, otp, 'FORGOT_PASSWORD');
        return {
            message: 'Password reset code sent to your email',
            email,
        };
    }
    async resetPasswordWithOtp(dto) {
        const email = dto.email.toLowerCase().trim();
        const otpRecord = await this.prisma.otpVerification.findFirst({
            where: {
                email,
                type: 'FORGOT_PASSWORD',
                isUsed: false,
                expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: 'desc' },
        });
        if (!otpRecord || otpRecord.otp !== dto.otp.trim()) {
            throw new BadRequestException('Invalid or expired password reset code');
        }
        const user = await this.prisma.user.findUnique({
            where: { email },
        });
        if (!user) {
            throw new NotFoundException('User account not found');
        }
        const passwordHash = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);
        await this.prisma.user.update({
            where: { email },
            data: { passwordHash },
        });
        await this.prisma.otpVerification.update({
            where: { id: otpRecord.id },
            data: { isUsed: true },
        });
        return {
            message: 'Password has been reset successfully. You can now log in with your new password.',
        };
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
        const token = await this.generateToken(user.id, user.email, user.role);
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
    async validateUser(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                role: true,
                isActive: true,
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
        if (!user || !user.isActive) {
            return null;
        }
        return user;
    }
    async generateToken(userId, email, role) {
        const payload = { sub: userId, email, role };
        return this.jwtService.signAsync(payload);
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