import argon2 from 'argon2';

import { env } from '../../config/env.js';

export const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

export const REFRESH_TTL_MS = env.refreshTokenTtlSeconds * 1000;

export const REFRESH_COOKIE_NAME = 'finanzas_refresh';

export const REFRESH_COOKIE_PATH = process.env.REFRESH_COOKIE_PATH || '/';

export const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'strict' as const,
  path: REFRESH_COOKIE_PATH,
  maxAge: env.refreshTokenTtlSeconds,
};

export const AUTH_EMAIL_MIN_LENGTH = 3;
export const AUTH_EMAIL_MAX_LENGTH = 254;
export const AUTH_PASSWORD_MIN_LENGTH = 1;
export const AUTH_NEW_PASSWORD_MIN_LENGTH = 8;
export const AUTH_PASSWORD_MAX_LENGTH = 128;
export const AUTH_DISPLAY_NAME_MIN_LENGTH = 1;
export const AUTH_DISPLAY_NAME_MAX_LENGTH = 100;
export const AUTH_REGISTER_DISPLAY_NAME_MAX_LENGTH = 120;
export const AUTH_REGISTER_EMAIL_MAX_LENGTH = 255;
