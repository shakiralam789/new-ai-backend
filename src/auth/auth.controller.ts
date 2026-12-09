import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import {
  RegisterDto,
  LoginDto,
  RequestSignupOtpDto,
  VerifySignupOtpDto,
  RequestForgotPasswordOtpDto,
  ResetPasswordWithOtpDto,
} from './dto/index.js';
import { Public, RateLimit } from '../common/decorators/index.js';
import { CurrentUser } from '../common/decorators/index.js';

@ApiTags('Authentication')
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @RateLimit(5, 10)
  @Post('register')
  @ApiOperation({ summary: 'Register a new user directly' })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @RateLimit(3, 10)
  @Post('signup/request-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Step 1: Request 6-digit OTP for new user signup' })
  async requestSignupOtp(@Body() dto: RequestSignupOtpDto) {
    return this.authService.requestSignupOtp(dto);
  }

  @Public()
  @RateLimit(10, 10)
  @Post('signup/verify-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Step 2: Verify OTP and finalize user signup' })
  async verifySignupOtp(@Body() dto: VerifySignupOtpDto) {
    return this.authService.verifySignupOtp(dto);
  }

  @Public()
  @RateLimit(3, 10)
  @Post('forgot-password/request-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Step 1: Request password reset OTP via email' })
  async requestForgotPasswordOtp(@Body() dto: RequestForgotPasswordOtpDto) {
    return this.authService.requestForgotPasswordOtp(dto);
  }

  @Public()
  @RateLimit(10, 10)
  @Post('forgot-password/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Step 2: Reset password with OTP' })
  async resetPasswordWithOtp(@Body() dto: ResetPasswordWithOtpDto) {
    return this.authService.resetPasswordWithOtp(dto);
  }

  @Public()
  @RateLimit(10)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  async getMe(@CurrentUser('id') userId: string) {
    return this.authService.getMe(userId);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout (client-side token disposal)' })
  async logout() {
    // JWT is stateless; logout is handled client-side by discarding the token.
    return { message: 'Logged out successfully' };
  }
}
