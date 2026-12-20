import type { NextFunction, Request, Response } from 'express';

import { env } from '../config/env.js';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../utils/auth-cookie.util.js';
import { AppError } from '../utils/app-error.js';

const trustedOrigin = new URL(env.CLIENT_URL).origin;

export function requireTrustedOrigin(req: Request, _res: Response, next: NextFunction): void {
  const origin = req.get('origin');
  const fetchSite = req.get('sec-fetch-site');

  // Reject requests explicitly identified as cross-site by the browser.
  if (fetchSite?.toLowerCase() === 'cross-site') {
    return next(new AppError('Cross-origin request rejected.', 403));
  }

  // If an Origin header exists, it must match our configured web client.
  if (origin !== undefined && origin !== trustedOrigin) {
    return next(new AppError('Untrusted request origin.', 403));
  }


  const hasAuthCookie =
    typeof req.cookies?.[ACCESS_COOKIE_NAME] === 'string' ||
    typeof req.cookies?.[REFRESH_COOKIE_NAME] === 'string';

  const hasBearerToken = /^Bearer\s+\S+$/i.test(req.get('authorization') ?? '');

  // Cookie authentication requires a trusted Origin.
  // Explicit Bearer authentication does not depend on browser Origin headers.
  if (hasAuthCookie && !hasBearerToken && origin === undefined) {
    return next(
      new AppError('Request origin is required for cookie authentication.', 403),
    );
  }

  next();
}
