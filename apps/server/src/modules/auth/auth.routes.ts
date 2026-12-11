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

const authRouter = Router();

authRouter.use(requireTrustedOrigin);
authRouter.post('/register', registerUser);
authRouter.post('/verify-email', verifyUserEmail);
authRouter.post('/resend-verification', resendVerification);

authRouter.post('/login', loginUser);
authRouter.post('/refresh', refreshUserSession);
authRouter.post('/logout', logoutUser);

export default authRouter;
