import type { NextFunction, Request, Response } from 'express';

import { ACCESS_COOKIE_NAME } from '../utils/auth-cookie.util.js';
import { AppError } from '../utils/app-error.js';
import { verifyAccessToken } from '../utils/token.util.js';

/**
 * Ensures that a request has a valid access token.
 *
 * Bearer credentials take precedence over cookies when explicitly supplied.
 * This supports native clients while retaining cookie authentication for web.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authorizationHeader = req.get('authorization');
  const bearerMatch = authorizationHeader?.match(/^Bearer(?:\s+(.*))?$/i);
  const hasBearerCredentials = bearerMatch !== undefined && bearerMatch !== null;

  const bearerToken = bearerMatch?.[1]?.trim();
  const cookieToken = req.cookies?.[ACCESS_COOKIE_NAME];

  const token = hasBearerCredentials
    ? bearerToken
    : typeof cookieToken === 'string'
      ? cookieToken
      : undefined;

  if (!token) {
    return next(new AppError('Authentication is required.', 401));
  }

  try {
    const payload = verifyAccessToken(token);

    req.user = {
      id: payload.sub,
      role: payload.role,
    };

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Restricts an endpoint to specific user roles.
 */
export function authorize(...allowedRoles: Array<'STUDENT' | 'ADMIN'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication is required.', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }

    next();
  };
}
