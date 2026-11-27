import { ConfigService } from '@nestjs/config';
export declare class MailService {
    private readonly configService;
    private readonly logger;
    private transporter;
    constructor(configService: ConfigService);
    sendOtpEmail(email: string, otp: string, type: 'SIGNUP' | 'FORGOT_PASSWORD'): Promise<boolean>;
    sendTeamInvitationEmail(email: string, inviteUrl: string, roleName: string, inviterName: string): Promise<boolean>;
}
