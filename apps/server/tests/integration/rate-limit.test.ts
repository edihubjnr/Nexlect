import { describe, expect, it } from 'vitest';
import request from 'supertest';

import app from '../../src/app.js';

const trustedOrigin = 'http://localhost:5173';

describe('Authentication rate limiting', () => {
  describe('POST /api/v1/auth/login', () => {
    it('should reject requests exceeding the login limit', async () => {
      for (let attempt = 1; attempt <= 5; attempt += 1) {
        await request(app)
          .post('/api/v1/auth/login')
          .set('Origin', trustedOrigin)
          .send({})
          .expect(400);
      }

      const response = await request(app)
        .post('/api/v1/auth/login')
        .set('Origin', trustedOrigin)
        .send({})
        .expect(429);

      expect(response.body).toMatchObject({
        success: false,
        status: 'fail',
        message: 'Too many login attempts. Please try again later.',
      });

      expect(response.headers['ratelimit']).toBeDefined();
    });
  });

  describe('POST /api/v1/auth/register', () => {
    it('should reject requests exceeding the registration limit', async () => {
      for (let attempt = 1; attempt <= 5; attempt += 1) {
        await request(app)
          .post('/api/v1/auth/register')
          .set('Origin', trustedOrigin)
          .send({})
          .expect(400);
      }

      const response = await request(app)
        .post('/api/v1/auth/register')
        .set('Origin', trustedOrigin)
        .send({})
        .expect(429);

      expect(response.body).toMatchObject({
        success: false,
        status: 'fail',
        message: 'Too many registration attempts. Please try again later.',
      });

      expect(response.headers['ratelimit']).toBeDefined();
    });
  });
});

