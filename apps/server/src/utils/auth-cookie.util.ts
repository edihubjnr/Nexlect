import type { CookieOptions, Response } from 'express';
import { durationToMilliseconds } from './token.util.js';
import { env } from '../config/env.js';

export const ACCESS_COOKIE_NAME = 'nexlect_access';
export const REFRESH_COOKIE_NAME = 'nexlect_refresh';

const isProduction = env.NODE_ENV === 'production';

const accessCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
};

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/api/v1/auth',
};

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...accessCookieOptions,
    maxAge: durationToMilliseconds(env.JWT_EXPIRES_IN),
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...refreshCookieOptions,
    maxAge: durationToMilliseconds(env.JWT_REFRESH_EXPIRES_IN),
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, accessCookieOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions);
}
