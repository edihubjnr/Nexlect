import type { NextFunction, Request, Response } from 'express';

import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const trustedOrigin = new URL(env.CLIENT_URL).origin;

/**
 * Rejects cross-origin state-changing browser requests.
 */
export function requireTrustedOrigin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const fetchSite = req.headers['sec-fetch-site'];
  const origin = req.headers.origin;

  if (fetchSite === 'cross-site') {
    return next(new AppError('Cross-origin request rejected.', 403));
  }

  if (origin && origin !== trustedOrigin) {
    return next(new AppError('Untrusted request origin.', 403));
  }

  next();
}