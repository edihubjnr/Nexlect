import type { Request, Response } from 'express';

import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  setAuthCookies,
} from '../../utils/auth-cookie.util.js';

import {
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
} from './auth.validation.js';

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

  setAuthCookies(
    res,
    result.accessToken,
    result.refreshToken,
  );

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

  setAuthCookies(
    res,
    result.accessToken,
    result.refreshToken,
  );

  return res.status(200).json({
    success: true,
    message: 'Your session has been refreshed.',
  });
}

export async function logoutUser(req: Request, res: Response) {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  await logout(
    typeof refreshToken === 'string' ? refreshToken : undefined,
  );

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