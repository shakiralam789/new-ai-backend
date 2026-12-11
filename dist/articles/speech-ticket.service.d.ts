import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
export declare class SpeechTicketService {
    private readonly jwt;
    private readonly secret;
    constructor(jwt: JwtService, config: ConfigService);
    issue(userId: string, articleId: string): Promise<string>;
    verify(ticket: string | undefined, articleId: string): void;
}
