import type { NextFunction, Request, Response } from 'express';

import { ACCESS_COOKIE_NAME } from '../utils/auth-cookie.util.js';
import { AppError } from '../utils/app-error.js';
import { verifyAccessToken } from '../utils/token.util.js';

/**
 * Ensures that a request has a valid access token.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const cookieToken = req.cookies?.[ACCESS_COOKIE_NAME];

  const authorizationHeader = req.headers.authorization;

  const bearerToken = authorizationHeader?.startsWith('Bearer ')
    ? authorizationHeader.slice(7)
    : undefined;

  const token = typeof cookieToken === 'string' ? cookieToken : bearerToken;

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
