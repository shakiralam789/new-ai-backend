import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomInt, timingSafeEqual } from 'crypto';
import { OtpType } from '@prisma/client';
import { signUserToken } from './jwt-config.js';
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
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

/** Cryptographically random 6-digit code. */
function generateOtp(): string {
  return randomInt(100000, 1000000).toString();
}

function otpMatches(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    await this.ensureSuperadmin();
  }

  /**
   * Creates the Superadmin account from SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD if it does
   * not exist yet. An existing account keeps its password: it is only overwritten from
   * the environment when SUPERADMIN_RESET_PASSWORD=true (use once to recover access,
   * then unset). The account is always kept active with the SUPER_ADMIN role.
   */
  async ensureSuperadmin() {
    const adminEmail = this.configService.get<string>('SUPERADMIN_EMAIL')?.toLowerCase().trim();
    const adminPassword = this.configService.get<string>('SUPERADMIN_PASSWORD');
    const adminName = this.configService.get<string>('SUPERADMIN_NAME') || 'Super Admin';
    const resetPassword = this.configService.get<string>('SUPERADMIN_RESET_PASSWORD') === 'true';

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
        if (!existingUser) return;
      }
      const passwordOk = needsPassword && !passwordProblem;

      if (!existingUser) {
        await this.prisma.user.create({
          data: {
            email: adminEmail,
            passwordHash: await bcrypt.hash(adminPassword!, SALT_ROUNDS),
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
                passwordHash: await bcrypt.hash(adminPassword!, SALT_ROUNDS),
                tokenVersion: { increment: 1 },
              }
            : {}),
        },
      });
      if (resetPassword && passwordOk) {
        this.logger.warn(
          `👑 [Superadmin Bootstrap] Password for ${adminEmail} was reset from the environment. ` +
            'Set SUPERADMIN_RESET_PASSWORD=false (or remove it) so it is not reset on every start.',
        );
      }
    } catch (err: any) {
      this.logger.warn(`Failed to bootstrap superadmin from env: ${err.message}`);
    }
  }

  /** Returns why the configured Superadmin password is unacceptable, or null if it is fine. */
  private superadminPasswordProblem(password: string | undefined): string | null {
    if (!password) return 'SUPERADMIN_PASSWORD is not set.';
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    const knownDefaults = ['admin123456', 'change-me-to-a-strong-password'];
    if (isProd && (password.length < 12 || knownDefaults.includes(password))) {
      return 'SUPERADMIN_PASSWORD must be at least 12 characters and not a default value in production.';
    }
    return null;
  }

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

    const token = await this.generateToken({ ...user, tokenVersion: 0 });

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
    const otp = generateOtp();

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
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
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
    const otpRecord = await this.consumeOtp(email, 'SIGNUP', dto.otp, 'Invalid or expired verification code');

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

    const token = await this.generateToken({ ...user, tokenVersion: 0 });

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
    // Same response whether or not the account exists, so this endpoint can't be
    // used to discover which emails are registered.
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
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    await this.mailService.sendOtpEmail(email, otp, 'FORGOT_PASSWORD');

    return genericResponse;
  }

  /**
   * Forgot Password - Step 2: Verify OTP and update password
   */
  async resetPasswordWithOtp(dto: ResetPasswordWithOtpDto) {
    const email = dto.email.toLowerCase().trim();
    await this.consumeOtp(email, 'FORGOT_PASSWORD', dto.otp, 'Invalid or expired password reset code');

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.isActive) {
      throw new BadRequestException('Invalid or expired password reset code');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);

    // Bumping tokenVersion signs out every existing session for this account.
    await this.prisma.user.update({
      where: { email },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });

    return {
      message: 'Password has been reset successfully. You can now log in with your new password.',
    };
  }

  /**
   * Checks a submitted OTP against the newest live code for this email and type.
   * A wrong guess counts against the code, which is burned after MAX_OTP_ATTEMPTS.
   * A correct guess marks the code used atomically, so it cannot be replayed.
   */
  private async consumeOtp(email: string, type: OtpType, submitted: string, errorMessage: string) {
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
      throw new BadRequestException(
        attempts >= MAX_OTP_ATTEMPTS ? 'Too many incorrect attempts. Please request a new code.' : errorMessage,
      );
    }

    // Claim the code only if it is still unused; loses the race against a concurrent request.
    const claimed = await this.prisma.otpVerification.updateMany({
      where: { id: otpRecord.id, isUsed: false },
      data: { isUsed: true },
    });
    if (claimed.count !== 1) {
      throw new BadRequestException(errorMessage);
    }
    return otpRecord;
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

  /**
   * Loads the user behind a JWT. Returns null (so the request is rejected) when the
   * account is missing or suspended, or when the token was issued before the user's
   * last password change.
   */
  async validateUser(userId: string, tokenVersion: number) {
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

  generateToken(user: { id: string; email: string; role: string; tokenVersion: number }) {
    return signUserToken(this.jwtService, user);
  }
}
