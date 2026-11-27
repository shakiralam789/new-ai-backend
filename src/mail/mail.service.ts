import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(private readonly configService: ConfigService) {
    const service = this.configService.get<string>('SMTP_SERVICE');
    const host = this.configService.get<string>('SMTP_HOST');
    const rawPort = this.configService.get<string | number>('SMTP_PORT');
    const port = rawPort ? Number(rawPort) : 587;
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');

    if (service && user && pass) {
      this.transporter = nodemailer.createTransport({
        service,
        auth: { user, pass },
      });
      this.logger.log(`SMTP Mailer initialized using service: ${service} (${user})`);
    } else if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      this.logger.log(`SMTP Mailer initialized with host: ${host}:${port}`);
    } else {
      this.logger.warn(
        '⚠️ SMTP credentials not configured in backend/.env. Real emails will NOT be delivered over the internet. OTP codes will be printed to terminal logs & returned as devOtp in development mode.',
      );
    }
  }

  /**
   * Send 6-digit verification OTP email (or output clearly to console in dev)
   */
  async sendOtpEmail(email: string, otp: string, type: 'SIGNUP' | 'FORGOT_PASSWORD') {
    const isSignup = type === 'SIGNUP';
    const subject = isSignup
      ? 'Verify your account - Bangladesh Intelligence Radar'
      : 'Password Reset OTP - Bangladesh Intelligence Radar';

    const actionText = isSignup
      ? 'verify your new Radar account'
      : 'reset your account password';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #047857; margin: 0; font-size: 22px; letter-spacing: -0.5px;">BANGLADESH RADAR</h2>
          <p style="color: #64748b; font-size: 13px; margin: 4px 0 0 0;">Strategic Intelligence & Policy Analytics</p>
        </div>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; text-align: center;">
          <p style="color: #334155; font-size: 14px; margin: 0 0 16px 0;">Use the 6-digit verification code below to ${actionText}:</p>
          <div style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0f172a; background: #ffffff; padding: 12px 20px; border-radius: 8px; border: 2px dashed #047857; display: inline-block;">
            ${otp}
          </div>
          <p style="color: #64748b; font-size: 12px; margin: 16px 0 0 0;">This code is valid for 10 minutes. Do not share this code with anyone.</p>
        </div>
        <p style="color: #94a3b8; font-size: 11px; text-align: center; margin-top: 24px;">
          If you did not request this verification, you can safely ignore this email.
        </p>
      </div>
    `;

    // Console output for seamless development without mandatory external SMTP
    this.logger.warn(`
╔════════════════════════════════════════════════════════════════════════╗
║  📧 RADAR OTP VERIFICATION DISPATCH                                   ║
║  To:      ${email.padEnd(59)}║
║  Purpose: ${type.padEnd(59)}║
║  OTP CODE: >>>  ${otp}  <<<                                            ║
║  Valid for: 10 minutes                                                 ║
╚════════════════════════════════════════════════════════════════════════╝
    `);

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: this.configService.get<string>('SMTP_FROM') || '"Bangladesh Radar" <no-reply@bir.local>',
          to: email,
          subject,
          html,
        });
        this.logger.log(`OTP email dispatched successfully to ${email}`);
      } catch (err: any) {
        this.logger.error(`Failed to dispatch email via SMTP: ${err.message}. OTP code remains valid in logs.`);
      }
    }

    return true;
  }

  /**
   * Send team invitation email with acceptance link
   */
  async sendTeamInvitationEmail(
    email: string,
    inviteUrl: string,
    roleName: string,
    inviterName: string,
  ) {
    const subject = `You've been invited to join the Bangladesh Radar Admin Team`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #6b21a8; margin: 0; font-size: 22px; letter-spacing: -0.5px;">BANGLADESH RADAR</h2>
          <p style="color: #64748b; font-size: 13px; margin: 4px 0 0 0;">Strategic Intelligence & Policy Analytics</p>
        </div>
        <div style="background-color: #faf5ff; border: 1px solid #e9d5ff; border-radius: 12px; padding: 24px; text-align: center;">
          <h3 style="color: #581c87; font-size: 18px; margin: 0 0 8px 0;">Admin Team Invitation</h3>
          <p style="color: #334155; font-size: 14px; margin: 0 0 16px 0;">
            <strong>${inviterName || 'The Superadmin'}</strong> has invited you to join the Administrative Team as:
          </p>
          <div style="font-size: 20px; font-weight: 800; color: #6b21a8; background: #ffffff; padding: 10px 20px; border-radius: 8px; border: 1px solid #d8b4fe; display: inline-block; margin-bottom: 20px;">
            ${roleName}
          </div>
          <div>
            <a href="${inviteUrl}" style="background-color: #6b21a8; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: bold; font-size: 14px; display: inline-block;">
              Accept Invitation & Join Team
            </a>
          </div>
          <p style="color: #64748b; font-size: 12px; margin: 16px 0 0 0;">
            You can also accept this invitation directly from your User Profile in Bangladesh Radar.
          </p>
        </div>
        <p style="color: #94a3b8; font-size: 11px; text-align: center; margin-top: 24px;">
          This invitation will expire in 7 days. If you were not expecting this, you can ignore this email.
        </p>
      </div>
    `;

    this.logger.warn(`
╔════════════════════════════════════════════════════════════════════════╗
║  👑 RADAR TEAM INVITATION DISPATCH                                    ║
║  To:      ${email.padEnd(59)}║
║  Role:    ${roleName.padEnd(59)}║
║  Accept:  ${inviteUrl.padEnd(59)}║
║  Valid:   7 days                                                       ║
╚════════════════════════════════════════════════════════════════════════╝
    `);

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: this.configService.get<string>('SMTP_FROM') || '"Bangladesh Radar Team" <admin@bir.local>',
          to: email,
          subject,
          html,
        });
        this.logger.log(`Team invitation email dispatched successfully to ${email}`);
      } catch (err: any) {
        this.logger.error(`Failed to dispatch team invitation email: ${err.message}`);
      }
    }

    return true;
  }
}
