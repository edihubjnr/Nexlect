import { Router } from 'express';
import { requireTrustedOrigin } from '../../middlewares/csrf.middleware.js';
import {
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
  resendVerification,
  verifyUserEmail,
} from './auth.controller.js';

import {
  googleLogin,
  googleCallback,
  microsoftLogin,
  microsoftCallback,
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

export default authRouter;