import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

import { requireTrustedOrigin } from '../../src/middlewares/csrf.middleware.js';
import { AppError } from '../../src/utils/app-error.js';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../../src/utils/auth-cookie.util.js';

interface RequestHeaders {
  origin?: string;
  'sec-fetch-site'?: string;
  authorization?: string;
}

function runMiddleware(headers: RequestHeaders = {}, cookies: Record<string, unknown> = {}) {
  const req = {
    get: (name: string) => headers[name.toLowerCase() as keyof RequestHeaders],
    cookies,
  } as unknown as Request;

  const res = {} as Response;
  const next = vi.fn() as NextFunction;

  requireTrustedOrigin(req, res, next);

  return next;
}

describe('requireTrustedOrigin middleware', () => {
  const trustedOrigin = 'http://localhost:5173';
  const untrustedOrigin = 'https://malicious.example';

  it('allows requests from the trusted web origin', () => {
    const next = runMiddleware({ origin: trustedOrigin });

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects requests from an untrusted origin', () => {
    const next = runMiddleware({ origin: untrustedOrigin });

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
      }),
    );
  });

  it('rejects cross-site requests even when the origin is trusted', () => {
    const next = runMiddleware({
      origin: trustedOrigin,
      'sec-fetch-site': 'cross-site',
    });

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
      }),
    );
  });

  it('allows native API requests without an Origin header', () => {
    const next = runMiddleware();

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it('allows Bearer-token requests without an Origin header', () => {
    const next = runMiddleware({}, {});

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects cookie-authenticated requests without an Origin header', () => {
    const next = runMiddleware(
      {},
      {
        [ACCESS_COOKIE_NAME]: 'test-access-token',
      },
    );

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
      }),
    );
  });

  it('also rejects requests missing Origin when only the refresh cookie exists', () => {
    const next = runMiddleware(
      {},
      {
        [REFRESH_COOKIE_NAME]: 'test-refresh-token',
      },
    );

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
      }),
    );
  });

  it('rejects a null Origin value', () => {
    const next = runMiddleware({ origin: 'null' });

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 403,
      }),
    );
  });

it('rejects requests without Origin when an access cookie exists, even with a Bearer token', () => {
  const next = runMiddleware(
    { authorization: 'Bearer mobile-access-token' },
    { [ACCESS_COOKIE_NAME]: 'stale-cookie-token' },
  );

  expect(next).toHaveBeenCalledOnce();
  expect(next).toHaveBeenCalledWith(
    expect.objectContaining({
      statusCode: 403,
      message: 'Request origin is required for cookie authentication.',
    }),
  );
});

  it('rejects cross-site requests even when they provide a Bearer token', () => {
    const next = runMiddleware({
      authorization: 'Bearer mobile-access-token',
      'sec-fetch-site': 'cross-site',
    });

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });
});
