import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
vi.mock('./repositories/admin', () => ({
  adminRepository: { byEmail: vi.fn(), byId: vi.fn(), login: vi.fn() },
}));
import { adminRepository } from './repositories/admin';
import { createApp } from './app';
import { signAdmin, verifyAdmin } from './services/auth';
import { config } from './config';
const app = createApp();
const origin = 'http://localhost:3000';
beforeEach(() => vi.clearAllMocks());
describe('admin auth', () => {
  it('requires a session for admin routes', async () => {
    expect((await request(app).get('/api/v1/admin/scholarships')).status).toBe(
      401,
    );
  });
  it('rejects missing and hostile origins before authentication', async () => {
    expect(
      (await request(app).post('/api/v1/admin/auth/login').send({})).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/v1/admin/auth/login')
          .set('Origin', 'https://evil.example')
          .send({})
      ).status,
    ).toBe(403);
  });
  it('validates login before querying users', async () => {
    const r = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', origin)
      .send({ email: 'bad', password: '' });
    expect(r.status).toBe(400);
    expect(adminRepository.byEmail).not.toHaveBeenCalled();
  });
  it('issues a scoped HttpOnly cookie for correct credentials', async () => {
    const passwordHash = await argon2.hash('correct-password', {
      type: argon2.argon2id,
    });
    vi.mocked(adminRepository.byEmail).mockResolvedValue({
      id: 'cadmin123',
      email: 'admin@example.com',
      passwordHash,
      role: 'ADMIN',
      lastLoginAt: null,
      createdAt: new Date(),
    });
    const r = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', origin)
      .send({ email: 'admin@example.com', password: 'correct-password' });
    expect(r.status).toBe(200);
    expect(r.headers['set-cookie'][0]).toContain('scholara_admin=');
    expect(r.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(r.headers['set-cookie'][0]).toContain('SameSite=Lax');
    expect(r.body.admin.passwordHash).toBeUndefined();
  });
  it('returns a generic failure for wrong credentials', async () => {
    vi.mocked(adminRepository.byEmail).mockResolvedValue(null);
    const r = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', origin)
      .send({ email: 'unknown@example.com', password: 'wrong' });
    expect(r.status).toBe(401);
    expect(r.body.error.message).toBe('Invalid email or password');
  });
  it('does not accept student, expired, or incorrectly signed JWTs', () => {
    for (const token of [
      jwt.sign({ kind: 'student' }, config.ADMIN_JWT_SECRET, {
        subject: 'student',
        issuer: 'scholara-api',
        audience: 'scholara-admin',
      }),
      jwt.sign({ kind: 'admin' }, config.ADMIN_JWT_SECRET, {
        expiresIn: -1,
        subject: 'admin',
        issuer: 'scholara-api',
        audience: 'scholara-admin',
      }),
      jwt.sign({ kind: 'admin' }, 'different-secret'),
    ])
      expect(() => verifyAdmin(token)).toThrow();
    expect(verifyAdmin(signAdmin('admin'))).toBe('admin');
  });
  it('checks the admin still exists on every request', async () => {
    vi.mocked(adminRepository.byId).mockResolvedValue(null);
    const r = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', `scholara_admin=${signAdmin('deleted')}`);
    expect(r.status).toBe(401);
  });
  it('clears the cookie on logout', async () => {
    const r = await request(app)
      .post('/api/v1/admin/auth/logout')
      .set('Origin', origin);
    expect(r.status).toBe(204);
    expect(r.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970');
  });
});
describe('security and health', () => {
  it('returns health with a request id and helmet headers', async () => {
    const r = await request(app).get('/health');
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ok');
    expect(r.headers['x-request-id']).toBeTruthy();
    expect(r.headers['x-content-type-options']).toBe('nosniff');
  });
  it('does not grant CORS to an unknown origin', async () => {
    const r = await request(app)
      .get('/health')
      .set('Origin', 'https://evil.example');
    expect(r.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('protects scheduled jobs', async () => {
    const r = await request(app).post('/api/v1/jobs/ingest');
    expect(r.status).toBe(401);
  });
  it('rejects invalid public filters without database access', async () => {
    const r = await request(app).get('/api/v1/scholarships?limit=5000');
    expect(r.status).toBe(400);
  });
  it('does not reveal unpublished records by status filtering', async () => {
    const r = await request(app).get('/api/v1/scholarships?status=DRAFT');
    expect(r.status).toBe(400);
  });
});

describe('Phase 3 access boundaries', () => {
  it('protects Magic Paste and source management with admin sessions', async () => {
    expect(
      (
        await request(app)
          .post('/api/v1/admin/ai/magic-paste')
          .set('Origin', origin)
          .send({ url: 'https://example.com' })
      ).status,
    ).toBe(401);
    expect(
      (await request(app).get('/api/v1/admin/ingestion/sources')).status,
    ).toBe(401);
  });
  it('keeps source management restricted to ADMIN and checks Origin', async () => {
    vi.mocked(adminRepository.byId).mockResolvedValue({
      id: 'editor',
      email: 'editor@example.invalid',
      role: 'EDITOR',
      passwordHash: 'unused',
      lastLoginAt: null,
      createdAt: new Date(),
    });
    expect(
      (
        await request(app)
          .get('/api/v1/admin/ingestion/sources')
          .set('Cookie', `scholara_admin=${signAdmin('editor')}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/v1/admin/ai/magic-paste')
          .send({ url: 'https://example.com' })
      ).status,
    ).toBe(403);
  });
  it('leaves deadline emails as a Phase 4 placeholder', async () => {
    expect(
      (
        await request(app)
          .post('/api/v1/jobs/deadline-alerts')
          .set('X-Cron-Secret', config.CRON_SECRET)
      ).status,
    ).toBe(501);
  });
});
