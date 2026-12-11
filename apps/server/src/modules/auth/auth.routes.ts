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

const authRouter = Router();

authRouter.post('/register', requireTrustedOrigin, registerUser);
authRouter.post('/verify-email', requireTrustedOrigin, verifyUserEmail);
authRouter.post('/resend-verification', requireTrustedOrigin, resendVerification);
authRouter.post('/login', requireTrustedOrigin, loginUser);
authRouter.post('/refresh', requireTrustedOrigin, refreshUserSession);
authRouter.post('/logout', requireTrustedOrigin, logoutUser);

authRouter.get('/google', googleLogin);
authRouter.get('/google/callback', googleCallback);

authRouter.get('/microsoft', microsoftLogin);
authRouter.get('/microsoft/callback', microsoftCallback);

export default authRouter;

