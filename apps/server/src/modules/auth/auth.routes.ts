import { Router } from 'express';
import { requireTrustedOrigin } from '../../middlewares/csrf.middleware.js';
import { authenticate } from '../../middlewares/auth.middleware.js';

import {
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
  resendVerification,
  verifyUserEmail,
  getCurrentUserProfile,
  googleLogin,
  googleCallback,
  microsoftLogin,
  microsoftCallback,
  mobileLoginUser,
  mobileRefreshUser,
  mobileLogoutUser,
} from './auth.controller.js';

import {
  registrationLimiter,
  loginLimiter,
  emailVerificationLimiter,
  resendVerificationLimiter,
  refreshLimiter,
  oauthInitiationLimiter,
} from '../../middlewares/rate-limit.middleware.js';

const authRouter = Router();

authRouter.get('/me', authenticate, getCurrentUserProfile);

authRouter.post('/register', registrationLimiter, requireTrustedOrigin, registerUser);

authRouter.post('/verify-email', emailVerificationLimiter, requireTrustedOrigin, verifyUserEmail);

authRouter.post(
  '/resend-verification',
  resendVerificationLimiter,
  requireTrustedOrigin,
  resendVerification,
);

authRouter.post('/login', loginLimiter, requireTrustedOrigin, loginUser);

authRouter.post('/refresh', refreshLimiter, requireTrustedOrigin, refreshUserSession);

authRouter.post('/logout', requireTrustedOrigin, logoutUser);

authRouter.get('/google', oauthInitiationLimiter, googleLogin);

authRouter.get('/google/callback', googleCallback);

authRouter.get('/microsoft', oauthInitiationLimiter, microsoftLogin);

authRouter.get('/microsoft/callback', microsoftCallback);

// Native mobile authentication endpoints.
authRouter.post('/mobile/login', loginLimiter, requireTrustedOrigin, mobileLoginUser);

authRouter.post('/mobile/refresh', refreshLimiter, requireTrustedOrigin, mobileRefreshUser);

authRouter.post('/mobile/logout', requireTrustedOrigin, mobileLogoutUser);

export default authRouter;
