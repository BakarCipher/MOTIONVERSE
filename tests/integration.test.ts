import { randomBytes } from 'node:crypto';
import { getTestAdmin } from './helpers/admin';
import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { db } from '../server/db';
import { app } from '../server/app';
import { defaults } from '../src/shared';
import { digest, token } from '../server/security';
const enabled = process.env.TEST_DATABASE === 'true';
describe.skipIf(!enabled)('real PostgreSQL application workflow', () => {
  const fixturePassword = randomBytes(24).toString('base64url');
  const changedPassword = randomBytes(24).toString('base64url');
  const email = `test-${Date.now()}@example.test`;
  const otherEmail = `other-${Date.now()}@example.test`;
  const agent = request.agent(app),
    other = request.agent(app),
    admin = request.agent(app);
  let csrf = '',
    otherCsrf = '',
    adminCsrf = '',
    preset = '',
    inquiry = '',
    project = '',
    asset = '';
  afterAll(async () => {
    await db.mediaAsset.deleteMany({ where: { name: 'test.png' } });
    await db.inquiry.deleteMany({ where: { email: { in: [email, otherEmail] } } });
    await db.analyticsEvent.deleteMany({ where: { user: { email: { in: [email, otherEmail] } } } });
    await db.user.deleteMany({ where: { email: { in: [email, otherEmail] } } });
    await db.creativeProject.deleteMany({ where: { slug: { startsWith: 'test-project-' } } });
    await db.$disconnect();
  });
  it('registers only normal users and rejects privileged fields', async () => {
    expect(
      (
        await agent
          .post('/api/auth/register')
          .send({ name: 'Test artist', email, password: fixturePassword, role: 'SUPER_ADMIN' })
      ).status,
    ).toBe(400);
    const r = await agent
      .post('/api/auth/register')
      .send({ name: 'Test artist', email, password: fixturePassword });
    expect(r.status).toBe(201);
    expect(r.body.user.role).toBe('USER');
    csrf = r.body.csrf;
    const b = await other
      .post('/api/auth/register')
      .send({ name: 'Other artist', email: otherEmail, password: fixturePassword });
    otherCsrf = b.body.csrf;
  });
  it('authenticates the development administrator', async () => {
    const r = await admin.post('/api/auth/login').send(getTestAdmin());
    expect(r.status).toBe(200);
    expect(r.body.user.role).toBe('SUPER_ADMIN');
    adminCsrf = r.body.csrf;
  });
  it('enforces backend roles, origin and session CSRF', async () => {
    expect((await agent.get('/api/admin/users')).status).toBe(403);
    expect(
      (await agent.post('/api/presets').send({ name: 'Private', config: defaults })).status,
    ).toBe(403);
    expect(
      (
        await agent
          .post('/api/presets')
          .set('x-csrf-token', csrf)
          .set('origin', 'https://evil.example')
          .send({ name: 'Private', config: defaults })
      ).status,
    ).toBe(403);
  });
  it('persists, updates, and isolates material presets', async () => {
    const r = await agent
      .post('/api/presets')
      .set('x-csrf-token', csrf)
      .send({ name: 'Private material', config: defaults });
    expect(r.status).toBe(201);
    preset = r.body.id;
    expect(
      (
        await other
          .patch(`/api/presets/${preset}`)
          .set('x-csrf-token', otherCsrf)
          .send({ name: 'Stolen', config: defaults })
      ).status,
    ).toBe(404);
    expect(
      (
        await agent
          .patch(`/api/presets/${preset}`)
          .set('x-csrf-token', csrf)
          .send({ name: 'Renamed', config: { ...defaults, roughness: 0.7 } })
      ).status,
    ).toBe(200);
    expect(
      (await agent.get('/api/presets')).body.find((p: any) => p.id === preset).config.roughness,
    ).toBe(0.7);
  });
  it('persists favorites and scene snapshots', async () => {
    expect(
      (await agent.post('/api/favorites/chromatic-core').set('x-csrf-token', csrf).send({})).status,
    ).toBe(200);
    expect((await agent.get('/api/favorites')).body[0].worldId).toBe('chromatic-core');
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jr1kAAAAASUVORK5CYII=';
    expect(
      (
        await agent
          .post('/api/snapshots')
          .set('x-csrf-token', csrf)
          .send({ config: defaults, image: png })
      ).status,
    ).toBe(201);
  });
  it('stores inquiries, responses, and owner-only history', async () => {
    const r = await agent.post('/api/inquiries').set('x-csrf-token', csrf).send({
      name: 'Test artist',
      email,
      projectType: 'WebGL',
      budget: 'Discuss',
      timeline: 'Flexible',
      description: 'An original interactive experience for our studio.',
    });
    expect(r.status).toBe(201);
    inquiry = r.body.id;
    expect(
      (
        await admin
          .post(`/api/admin/inquiries/${inquiry}/respond`)
          .set('x-csrf-token', adminCsrf)
          .send({ body: 'Let’s explore your idea.' })
      ).status,
    ).toBe(200);
    const workspace = (await agent.get('/api/workspace')).body;
    expect(workspace.inquiries[0].responses).toHaveLength(1);
    expect(workspace.snapshots).toHaveLength(1);
    expect((await other.get('/api/workspace')).body.inquiries).toHaveLength(0);
  });
  it('supports project CRUD and public publishing', async () => {
    const r = await admin
      .post('/api/admin/projects')
      .set('x-csrf-token', adminCsrf)
      .send({ ...demoProject(), slug: `test-project-${Date.now()}` });
    expect(r.status).toBe(201);
    project = r.body.id;
    expect((await request(app).get(`/api/projects/${r.body.slug}`)).status).toBe(200);
    expect(
      (
        await admin
          .patch(`/api/admin/projects/${project}`)
          .set('x-csrf-token', adminCsrf)
          .send({ ...demoProject(), slug: r.body.slug, status: 'DRAFT' })
      ).status,
    ).toBe(200);
    expect((await request(app).get(`/api/projects/${r.body.slug}`)).status).toBe(404);
  });
  it('uploads validated media and rejects unsafe content', async () => {
    expect(
      (
        await admin
          .post('/api/admin/media')
          .set('x-csrf-token', adminCsrf)
          .attach('file', Buffer.from('<script>alert(1)</script>'), 'fake.png')
      ).status,
    ).toBe(400);
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jr1kAAAAASUVORK5CYII=',
      'base64',
    );
    const r = await admin
      .post('/api/admin/media')
      .set('x-csrf-token', adminCsrf)
      .attach('file', png, 'test.png');
    expect(r.status).toBe(201);
    asset = r.body.id;
    expect((await request(app).get(`/uploads/${r.body.filename}`)).status).toBe(403);
    expect(
      (await admin.delete(`/api/admin/media/${asset}`).set('x-csrf-token', adminCsrf)).status,
    ).toBe(200);
  });
  it('publishes CMS changes, reports real counts, and produces reports', async () => {
    const before = (await admin.get('/api/admin/content')).body.find((c: any) => c.id === 'studio');
    expect(
      (
        await admin.put('/api/admin/content/studio').set('x-csrf-token', adminCsrf).send({
          title: 'Verified studio title',
          body: 'Original studio body',
          status: 'PUBLISHED',
        })
      ).status,
    ).toBe(200);
    expect(
      (await request(app).get('/api/content')).body.find((c: any) => c.id === 'studio').title,
    ).toBe('Verified studio title');
    await admin
      .put('/api/admin/content/studio')
      .set('x-csrf-token', adminCsrf)
      .send({ title: before.title, body: before.body, status: before.status });
    const r = await admin.get('/api/admin/stats');
    expect(r.body.users).toBeGreaterThanOrEqual(3);
    expect((await admin.get('/api/admin/reports?format=csv')).text).toContain('Metric,Count');
    const pdf = await admin.get('/api/admin/reports?format=pdf');
    expect(pdf.headers['content-type']).toContain('application/pdf');
  });
  it('deletes presets and revokes logged-out sessions', async () => {
    expect((await agent.delete(`/api/presets/${preset}`).set('x-csrf-token', csrf)).status).toBe(
      200,
    );
    await agent.post('/api/auth/logout').set('x-csrf-token', csrf);
    expect((await agent.get('/api/workspace')).status).toBe(401);
  });
  it('consumes password resets once and revokes existing sessions', async () => {
    const secret = token();
    await db.passwordReset.create({
      data: { id: digest(secret), email: otherEmail, expiresAt: new Date(Date.now() + 60000) },
    });
    expect(
      (
        await request(app)
          .post('/api/auth/reset')
          .send({ token: secret, password: changedPassword })
      ).status,
    ).toBe(200);
    expect((await other.get('/api/workspace')).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/auth/reset')
          .send({ token: secret, password: changedPassword })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .send({ email: otherEmail, password: changedPassword })
      ).status,
    ).toBe(200);
  });
  it('validates world settings and exposes only published worlds', async () => {
    const original = (await admin.get('/api/admin/worlds')).body.find(
      (w: any) => w.id === 'digital-terrain',
    );
    expect(
      (
        await admin
          .patch('/api/admin/worlds/digital-terrain')
          .set('x-csrf-token', adminCsrf)
          .send({
            title: original.title,
            description: original.description,
            status: 'PUBLISHED',
            config: { ...original.config, shader: 'unsafe' },
          })
      ).status,
    ).toBe(400);
    await admin.patch('/api/admin/worlds/digital-terrain').set('x-csrf-token', adminCsrf).send({
      title: original.title,
      description: original.description,
      status: 'DRAFT',
      config: original.config,
    });
    expect(
      (await request(app).get('/api/worlds')).body.some((w: any) => w.id === 'digital-terrain'),
    ).toBe(false);
    await admin.patch('/api/admin/worlds/digital-terrain').set('x-csrf-token', adminCsrf).send({
      title: original.title,
      description: original.description,
      status: original.status,
      config: original.config,
    });
  });
});
function demoProject() {
  return {
    title: 'Test original project',
    slug: 'test-project',
    category: '3D Experiences',
    description: 'An original test demonstration project.',
    process: 'Procedural geometry.',
    technologies: ['Three.js'],
    color: '#C084FC',
    world: 'chromatic-core',
    featured: false,
    status: 'PUBLISHED',
  };
}
