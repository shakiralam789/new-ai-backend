import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import {
  RegisterDto,
  LoginDto,
  RequestSignupOtpDto,
  VerifySignupOtpDto,
  RequestForgotPasswordOtpDto,
  ResetPasswordWithOtpDto,
} from './dto/index.js';

const SALT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  async register(dto: RegisterDto) {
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

  /**
   * Step 1: Validate email uniqueness, generate 6-digit OTP, store registration metadata, dispatch email
   */
  async requestSignupOtp(dto: RequestSignupOtpDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Invalidate existing unused signup OTPs for this email
    await this.prisma.otpVerification.updateMany({
      where: { email, type: 'SIGNUP', isUsed: false },
      data: { isUsed: true },
    });

    // Store OTP with pending user details
    await this.prisma.otpVerification.create({
      data: {
        email,
        otp,
        type: 'SIGNUP',
        metadata: {
          name: dto.name.trim(),
          passwordHash,
        },
        expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      },
    });

    await this.mailService.sendOtpEmail(email, otp, 'SIGNUP');

    return {
      message: 'Verification code sent to your email',
      email,
    };
  }

  /**
   * Step 2: Verify 6-digit OTP, commit user into database, return JWT token
   */
  async verifySignupOtp(dto: VerifySignupOtpDto) {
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

    const metadata = otpRecord.metadata as { name: string; passwordHash: string } | null;
    if (!metadata || !metadata.passwordHash) {
      throw new BadRequestException('Registration session expired. Please register again.');
    }

    // Create user and initial profile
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

    // Mark OTP as used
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

  /**
   * Forgot Password - Step 1: Generate OTP and send email
   */
  async requestForgotPasswordOtp(dto: RequestForgotPasswordOtpDto) {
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

    // Invalidate existing unused forgot password OTPs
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

  /**
   * Forgot Password - Step 2: Verify OTP and update password
   */
  async resetPasswordWithOtp(dto: ResetPasswordWithOtpDto) {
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

  async login(dto: LoginDto) {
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

  async getMe(userId: string) {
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

  async validateUser(userId: string) {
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

  private async generateToken(userId: string, email: string, role: string) {
    const payload = { sub: userId, email, role };
    return this.jwtService.signAsync(payload);
  }
}
