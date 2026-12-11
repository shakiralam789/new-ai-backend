import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { resolveJwtSecret } from '../auth/jwt-config.js';

interface SpeechTicketPayload {
  sub: string;
  aid: string;
  use: 'speech';
}

/**
 * Listening is for signed-in users. The plan request carries the user's login token, but
 * an <audio> element cannot send one, so the plan hands out a short-lived ticket for that
 * one article that the audio and timing URLs carry instead.
 *
 * Tickets are signed with a key derived from (not equal to) the login secret, so a ticket
 * can never pass as a login token and a login token can never pass as a ticket.
 */
@Injectable()
export class SpeechTicketService {
  private readonly secret: string;

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.secret = `${resolveJwtSecret(config)}:speech-ticket`;
  }

  issue(userId: string, articleId: string): Promise<string> {
    const payload: SpeechTicketPayload = { sub: userId, aid: articleId, use: 'speech' };
    return this.jwt.signAsync(payload, { secret: this.secret, expiresIn: '6h' });
  }

  verify(ticket: string | undefined, articleId: string): void {
    if (!ticket) throw new UnauthorizedException('Sign in to listen to articles.');
    try {
      const payload = this.jwt.verify<SpeechTicketPayload>(ticket, { secret: this.secret });
      if (payload.use === 'speech' && payload.aid === articleId) return;
    } catch {
      // fall through
    }
    throw new UnauthorizedException('Sign in to listen to articles.');
  }
}
