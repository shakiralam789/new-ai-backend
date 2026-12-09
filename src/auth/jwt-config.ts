import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { JwtModuleOptions, JwtService } from '@nestjs/jwt';

const logger = new Logger('JwtConfig');

/** Placeholder secrets that ship in example files. Never acceptable in production. */
const KNOWN_PLACEHOLDER_SECRETS = new Set([
  'dev-secret-change-in-production-32chars-min',
  'change-this-to-a-random-secret-in-production',
]);
const DEV_ONLY_SECRET = 'dev-secret-change-in-production-32chars-min';
const MIN_PRODUCTION_SECRET_LENGTH = 32;

let warnedAboutDevSecret = false;

export function isProduction(config: ConfigService): boolean {
  return config.get<string>('NODE_ENV') === 'production';
}

/**
 * Returns the JWT signing secret.
 * In production it must be set, at least 32 characters, and not a known placeholder;
 * otherwise the app refuses to start. Outside production a missing secret falls back
 * to a dev-only value with a warning.
 */
export function resolveJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET')?.trim();

  if (isProduction(config)) {
    if (!secret || secret.length < MIN_PRODUCTION_SECRET_LENGTH || KNOWN_PLACEHOLDER_SECRETS.has(secret)) {
      throw new Error(
        `JWT_SECRET must be set to a random value of at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production ` +
          '(generate one with: openssl rand -base64 48).',
      );
    }
    return secret;
  }

  if (!secret) {
    if (!warnedAboutDevSecret) {
      logger.warn('JWT_SECRET is not set; using an insecure development-only secret.');
      warnedAboutDevSecret = true;
    }
    return DEV_ONLY_SECRET;
  }
  return secret;
}

/** Shared JwtModule options so every module signs and verifies with the same settings. */
export function jwtModuleOptions(config: ConfigService): JwtModuleOptions {
  return {
    secret: resolveJwtSecret(config),
    signOptions: {
      expiresIn: (config.get<string>('JWT_EXPIRES_IN') || '7d') as any,
    },
  };
}

/** Claims carried in our access tokens. `tv` is the user's token version at signing time. */
export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  tv?: number;
}

/**
 * Signs an access token for a user. The token embeds the user's current tokenVersion,
 * so bumping that version (on password change or reset) invalidates every older token.
 */
export function signUserToken(
  jwtService: JwtService,
  user: { id: string; email: string; role: string; tokenVersion: number },
): Promise<string> {
  const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role, tv: user.tokenVersion };
  return jwtService.signAsync(payload);
}
