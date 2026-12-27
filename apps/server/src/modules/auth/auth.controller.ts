import type { Request, Response } from 'express';

import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  setAuthCookies,
} from '../../utils/auth-cookie.util.js';

import {
  getCurrentUser,
  login,
  logout,
  refreshSession,
  register,
  resendVerificationEmail,
  verifyEmail,
} from './auth.service.js';

import {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
  mobileRefreshSchema,
  mobileLogoutSchema,
} from './auth.validation.js';

import {
  startGoogleAuthentication,
  completeGoogleAuthentication,
} from './providers/google.provider.js';

import {
  startMicrosoftAuthentication,
  completeMicrosoftAuthentication,
} from './providers/microsoft.provider.js';

import { env } from '../../config/env.js';
import { durationToMilliseconds } from '../../utils/token.util.js';
import { AppError } from '../../utils/app-error.js';

function createMobileTokenResponse(result: {
  accessToken: string;
  refreshToken: string;
}) {
  return {
    tokenType: 'Bearer' as const,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    accessTokenExpiresIn: durationToMilliseconds(env.JWT_EXPIRES_IN) / 1000,
    refreshTokenExpiresIn:
      durationToMilliseconds(env.JWT_REFRESH_EXPIRES_IN) / 1000,
  };
}

export async function mobileLoginUser(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);

  const result = await login(input);

  return res.status(200).json({
    success: true,
    message: 'You have signed in successfully.',
    data: {
      user: result.user,
      tokens: createMobileTokenResponse(result),
    },
  });
}

export async function mobileRefreshUser(req: Request, res: Response) {
  const input = mobileRefreshSchema.parse(req.body);

  const result = await refreshSession(input.refreshToken);

  return res.status(200).json({
    success: true,
    message: 'Your session has been refreshed.',
    data: {
      tokens: createMobileTokenResponse(result),
    },
  });
}

export async function mobileLogoutUser(req: Request, res: Response) {
  const input = mobileLogoutSchema.parse(req.body);

  await logout(input.refreshToken);

  return res.status(200).json({
    success: true,
    message: 'You have signed out successfully.',
  });
}

export async function registerUser(req: Request, res: Response) {
  const input = registerSchema.parse(req.body);
  const user = await register(input);

  return res.status(201).json({
    success: true,
    message: 'Account created. Please check your email to verify your account.',
    data: { user },
  });
}

export async function verifyUserEmail(req: Request, res: Response) {
  const input = verifyEmailSchema.parse(req.body);

  const result = await verifyEmail(input.token);

  return res.status(200).json({
    success: true,
    message: 'Your email address has been verified successfully.',
    data: result,
  });
}

export async function loginUser(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);

  const result = await login(input);

  setAuthCookies(res, result.accessToken, result.refreshToken);

  return res.status(200).json({
    success: true,
    message: 'You have signed in successfully.',
    data: {
      user: result.user,
    },
  });
}

export async function refreshUserSession(req: Request, res: Response) {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  if (typeof refreshToken !== 'string' || !refreshToken) {
    clearAuthCookies(res);

    return res.status(401).json({
      success: false,
      message: 'Authentication session is missing.',
    });
  }

  const result = await refreshSession(refreshToken);

  setAuthCookies(res, result.accessToken, result.refreshToken);

  return res.status(200).json({
    success: true,
    message: 'Your session has been refreshed.',
  });
}

export async function logoutUser(req: Request, res: Response) {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  await logout(typeof refreshToken === 'string' ? refreshToken : undefined);

  clearAuthCookies(res);

  return res.status(200).json({
    success: true,
    message: 'You have signed out successfully.',
  });
}

export async function resendVerification(req: Request, res: Response) {
  const { email } = resendVerificationSchema.parse(req.body);

  const result = await resendVerificationEmail(email);

  return res.status(200).json({
    success: true,
    message: result.message,
  });
}

export async function googleLogin(_req: Request, res: Response) {
  const authorizationUrl = await startGoogleAuthentication();

  return res.redirect(302, authorizationUrl);
}

export async function googleCallback(req: Request, res: Response) {
  const callbackUrl = new URL(
    req.originalUrl,
    env.GOOGLE_CALLBACK_URL,
  );

  const result = await completeGoogleAuthentication(callbackUrl);

  if (result.requiresEmailVerification) {
    return res.redirect(
      302,
      `${env.AUTH_SUCCESS_REDIRECT_URL}?verification=pending`,
    );
  }

  setAuthCookies(
    res,
    result.accessToken,
    result.refreshToken,
  );

  return res.redirect(302, env.AUTH_SUCCESS_REDIRECT_URL);
}

export async function microsoftLogin(_req: Request, res: Response) {
  const authorizationUrl = await startMicrosoftAuthentication();

  return res.redirect(302, authorizationUrl);
}

export async function microsoftCallback(req: Request, res: Response) {
  const callbackUrl = new URL(
    req.originalUrl,
    env.MICROSOFT_CALLBACK_URL,
  );

  const result = await completeMicrosoftAuthentication(callbackUrl);

  if (result.requiresEmailVerification) {
    return res.redirect(
      302,
      `${env.AUTH_SUCCESS_REDIRECT_URL}?verification=pending`,
    );
  }

  setAuthCookies(
    res,
    result.accessToken,
    result.refreshToken,
  );

  return res.redirect(302, env.AUTH_SUCCESS_REDIRECT_URL);
}

// Get the currently authenticated user's profile
export async function getCurrentUserProfile(req: Request, res: Response) {
  if (!req.user) {
    throw new AppError('Authentication is required.', 401);
  }

  const user = await getCurrentUser(req.user.id);

  return res.status(200).json({
    success: true,
    message: 'Authenticated user retrieved successfully.',
    data: { user },
  });
}