var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Controller, Post, Get, Body, HttpCode, HttpStatus, } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { RegisterDto, LoginDto, RequestSignupOtpDto, VerifySignupOtpDto, RequestForgotPasswordOtpDto, ResetPasswordWithOtpDto, } from './dto/index.js';
import { Public, RateLimit } from '../common/decorators/index.js';
import { CurrentUser } from '../common/decorators/index.js';
let AuthController = class AuthController {
    authService;
    constructor(authService) {
        this.authService = authService;
    }
    async register(dto) {
        return this.authService.register(dto);
    }
    async requestSignupOtp(dto) {
        return this.authService.requestSignupOtp(dto);
    }
    async verifySignupOtp(dto) {
        return this.authService.verifySignupOtp(dto);
    }
    async requestForgotPasswordOtp(dto) {
        return this.authService.requestForgotPasswordOtp(dto);
    }
    async resetPasswordWithOtp(dto) {
        return this.authService.resetPasswordWithOtp(dto);
    }
    async login(dto) {
        return this.authService.login(dto);
    }
    async getMe(userId) {
        return this.authService.getMe(userId);
    }
    async logout() {
        return { message: 'Logged out successfully' };
    }
};
__decorate([
    Public(),
    RateLimit(5, 10),
    Post('register'),
    ApiOperation({ summary: 'Register a new user directly' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RegisterDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "register", null);
__decorate([
    Public(),
    RateLimit(3, 10),
    Post('signup/request-otp'),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary: 'Step 1: Request 6-digit OTP for new user signup' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RequestSignupOtpDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestSignupOtp", null);
__decorate([
    Public(),
    RateLimit(10, 10),
    Post('signup/verify-otp'),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary: 'Step 2: Verify OTP and finalize user signup' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [VerifySignupOtpDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifySignupOtp", null);
__decorate([
    Public(),
    RateLimit(3, 10),
    Post('forgot-password/request-otp'),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary: 'Step 1: Request password reset OTP via email' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RequestForgotPasswordOtpDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "requestForgotPasswordOtp", null);
__decorate([
    Public(),
    RateLimit(10, 10),
    Post('forgot-password/reset'),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary: 'Step 2: Reset password with OTP' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [ResetPasswordWithOtpDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "resetPasswordWithOtp", null);
__decorate([
    Public(),
    RateLimit(10),
    Post('login'),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary: 'Login with email and password' }),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [LoginDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    Get('me'),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Get current user profile' }),
    __param(0, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "getMe", null);
__decorate([
    Post('logout'),
    HttpCode(HttpStatus.OK),
    ApiBearerAuth(),
    ApiOperation({ summary: 'Logout (client-side token disposal)' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
AuthController = __decorate([
    ApiTags('Authentication'),
    Controller('api/v1/auth'),
    __metadata("design:paramtypes", [AuthService])
], AuthController);
export { AuthController };
//# sourceMappingURL=auth.controller.js.map