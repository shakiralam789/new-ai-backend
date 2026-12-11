var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { resolveJwtSecret } from '../auth/jwt-config.js';
let SpeechTicketService = class SpeechTicketService {
    jwt;
    secret;
    constructor(jwt, config) {
        this.jwt = jwt;
        this.secret = `${resolveJwtSecret(config)}:speech-ticket`;
    }
    issue(userId, articleId) {
        const payload = { sub: userId, aid: articleId, use: 'speech' };
        return this.jwt.signAsync(payload, { secret: this.secret, expiresIn: '6h' });
    }
    verify(ticket, articleId) {
        if (!ticket)
            throw new UnauthorizedException('Sign in to listen to articles.');
        try {
            const payload = this.jwt.verify(ticket, { secret: this.secret });
            if (payload.use === 'speech' && payload.aid === articleId)
                return;
        }
        catch {
        }
        throw new UnauthorizedException('Sign in to listen to articles.');
    }
};
SpeechTicketService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [JwtService,
        ConfigService])
], SpeechTicketService);
export { SpeechTicketService };
//# sourceMappingURL=speech-ticket.service.js.map