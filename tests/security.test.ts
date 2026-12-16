import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { getDevelopmentAdmin } from '../server/development';

vi.mock('../server/db.js', () => ({
  db: {
    session: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
    passwordReset: { create: vi.fn(), deleteMany: vi.fn() },
  },
}));
import { db } from '../server/db';
import { app } from '../server/app';

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('release credential and authentication regressions', () => {
  it('never enables development provisioning by default or in production', () => {
    expect(getDevelopmentAdmin({})).toBeNull();
    expect(getDevelopmentAdmin({ NODE_ENV: 'production', SEED_DEV_ADMIN: 'true' })).toBeNull();
  });
  it('requires explicit private seed credentials and normalizes the identity', () => {
    expect(() => getDevelopmentAdmin({ SEED_DEV_ADMIN: 'true' })).toThrow(/DEV_ADMIN_EMAIL/);
    const password = randomBytes(24).toString('base64url');
    expect(
      getDevelopmentAdmin({
        SEED_DEV_ADMIN: 'true',
        DEV_ADMIN_EMAIL: 'Artist@Example.Test',
        DEV_ADMIN_PASSWORD: password,
      }),
    ).toEqual({ email: 'artist@example.test', password });
  });
  it('rejects malformed and JSON session cookies without querying the database', async () => {
    for (const cookie of ['short', encodeURIComponent('j:{"bad":true}')]) {
      const response = await request(app).get('/api/auth/me').set('Cookie', `mv_session=${cookie}`);
      expect(response.status).toBe(200);
      expect(response.body.user).toBeNull();
    }
    expect(db.session.findUnique).not.toHaveBeenCalled();
  });
  it('does not reveal account existence when production reset delivery is unavailable', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('RESET_MAIL_WEBHOOK', '');
    vi.mocked(db.user.findUnique)
      .mockResolvedValueOnce({ id: 'fixture' } as any)
      .mockResolvedValueOnce(null);
    vi.mocked(db.passwordReset.create).mockResolvedValue({} as any);
    vi.mocked(db.passwordReset.deleteMany).mockResolvedValue({ count: 1 });
    const known = await request(app)
      .post('/api/auth/forgot')
      .send({ email: 'artist@example.test' });
    const unknown = await request(app)
      .post('/api/auth/forgot')
      .send({ email: 'unknown@example.test' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(known.status);
    expect(known.body).toEqual(unknown.body);
    expect(db.passwordReset.deleteMany).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(known.body)).not.toContain('token=');
  });
  it('keeps the generic response and removes an undelivered webhook reset token', async () => {
    vi.stubEnv('RESET_MAIL_WEBHOOK', 'https://mail.example.test/reset');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Adapter unavailable.')));
    vi.mocked(db.user.findUnique).mockResolvedValue({ id: 'fixture' } as any);
    vi.mocked(db.passwordReset.create).mockResolvedValue({} as any);
    vi.mocked(db.passwordReset.deleteMany).mockResolvedValue({ count: 1 });
    const response = await request(app)
      .post('/api/auth/forgot')
      .send({ email: 'artist@example.test' });
    expect(response.status).toBe(200);
    expect(db.passwordReset.deleteMany).toHaveBeenCalledTimes(1);
    expect(response.body).not.toHaveProperty('error');
  });
});
