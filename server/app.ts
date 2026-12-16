import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import argon2 from 'argon2';
import { z } from 'zod';
import multer from 'multer';
import { mkdir, writeFile, unlink, readFile } from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { db } from './db.js';
import {
  authenticate,
  csrf,
  requireUser,
  permit,
  startSession,
  publicUser,
  token,
  digest,
  audit,
} from './security.js';
import { configSchema, inquirySchema, projectSchema, worldIds } from '../src/shared.js';

export const app = express();
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        workerSrc: ["'self'", 'blob:'],
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(express.json({ limit: '8mb' }), cookieParser());
app.use(
  '/api',
  rateLimit({ windowMs: 60000, limit: 240, standardHeaders: 'draft-8', legacyHeaders: false }),
);
app.get('/api/health', async (_req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: true });
  } catch {
    res.status(503).json({
      status: 'unavailable',
      database: false,
      error: 'PostgreSQL is unavailable. Follow README setup instructions.',
    });
  }
});
app.use('/api', authenticate, csrf);
const authLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 25,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
const password = z.string().min(12).max(128);
const login = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
});
const register = login.extend({ password, name: z.string().trim().min(2).max(100) }).strict();
app.get('/api/auth/me', (req, res) => res.json({ user: req.user ?? null, csrf: req.csrf ?? null }));
app.post('/api/auth/register', authLimit, async (req, res) => {
  const input = register.parse(req.body);
  const user = await db.user.create({
    data: { ...input, password: await argon2.hash(input.password, { type: argon2.argon2id }) },
  });
  const csrf = await startSession(user.id, res);
  await audit(user.id, 'REGISTER');
  res.status(201).json({ user: publicUser(user), csrf });
});
app.post('/api/auth/login', authLimit, async (req, res) => {
  const input = login.parse(req.body);
  const user = await db.user.findUnique({ where: { email: input.email } });
  if (!user || !user.active || !(await argon2.verify(user.password, input.password)))
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  const csrf = await startSession(user.id, res);
  await audit(user.id, 'LOGIN');
  res.json({ user: publicUser(user), csrf });
});
app.post('/api/auth/logout', requireUser, async (req, res) => {
  await db.session.deleteMany({ where: { id: req.sessionId } });
  res.clearCookie('mv_session', { path: '/' }).json({ ok: true });
});
app.post('/api/auth/forgot', authLimit, async (req, res) => {
  const email = z.email().parse(req.body.email).toLowerCase();
  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    const secret = token();
    await db.passwordReset.create({
      data: { id: digest(secret), email, expiresAt: new Date(Date.now() + 3600000) },
    });
    const url = `${process.env.APP_ORIGIN}/reset-password?token=${secret}`;
    try {
      if (process.env.RESET_MAIL_WEBHOOK) {
        const response = await fetch(process.env.RESET_MAIL_WEBHOOK, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.RESET_MAIL_TOKEN ?? ''}`,
          },
          body: JSON.stringify({ email, url }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error('Reset delivery failed.');
      } else if (process.env.NODE_ENV !== 'production') {
        console.info('Development password reset link:', url);
      } else throw new Error('Reset delivery is not configured.');
    } catch {
      await db.passwordReset.deleteMany({ where: { id: digest(secret) } });
      // Do not reveal account existence through delivery errors or log the recipient/token.
      console.error('Password reset delivery unavailable. Check the mail adapter configuration.');
    }
  }
  res.json({
    message:
      'If an account exists, a reset link has been sent. In local development, check the API terminal.',
  });
});
app.post('/api/auth/reset', authLimit, async (req, res) => {
  const input = z.object({ token: z.string().length(64), password }).parse(req.body);
  const id = digest(input.token);
  const hash = await argon2.hash(input.password, { type: argon2.argon2id });
  await db.$transaction(async (tx) => {
    const reset = await tx.passwordReset.findUnique({ where: { id } });
    if (!reset || reset.expiresAt < new Date())
      throw Object.assign(new Error('Reset link has expired.'), { status: 400 });
    await tx.passwordReset.delete({ where: { id } });
    const u = await tx.user.update({ where: { email: reset.email }, data: { password: hash } });
    await tx.passwordReset.deleteMany({ where: { email: reset.email } });
    await tx.session.deleteMany({ where: { userId: u.id } });
  });
  res.json({ ok: true });
});
app.patch('/api/profile', requireUser, async (req, res) => {
  const input = z.object({ name: z.string().min(2).max(100) }).parse(req.body);
  res.json(publicUser(await db.user.update({ where: { id: req.user!.id }, data: input })));
});
app.post('/api/profile/password', requireUser, authLimit, async (req, res) => {
  const input = z.object({ current: z.string(), password }).parse(req.body);
  const u = await db.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await argon2.verify(u.password, input.current)))
    return res.status(400).json({ error: 'Current password is incorrect.' });
  await db.$transaction([
    db.user.update({
      where: { id: u.id },
      data: { password: await argon2.hash(input.password, { type: argon2.argon2id }) },
    }),
    db.session.deleteMany({ where: { userId: u.id } }),
  ]);
  res.clearCookie('mv_session').json({ ok: true });
});
app.get('/api/content', async (_req, res) =>
  res.json(await db.contentSection.findMany({ where: { status: 'PUBLISHED' } })),
);
app.get('/api/worlds', async (_req, res) =>
  res.json(
    await db.worldConfiguration.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { id: 'asc' },
    }),
  ),
);
app.get('/api/projects', async (_req, res) =>
  res.json(
    await db.creativeProject.findMany({
      where: { status: 'PUBLISHED' },
      include: { media: { include: { asset: true } } },
      orderBy: { createdAt: 'desc' },
    }),
  ),
);
app.get('/api/projects/:slug', async (req, res) => {
  const p = await db.creativeProject.findFirst({
    where: { slug: req.params.slug, status: 'PUBLISHED' },
    include: { media: { include: { asset: true } } },
  });
  res.status(p ? 200 : 404).json(p ?? { error: 'Project not found.' });
});
const eventSchema = z.object({
  type: z.enum(['WORLD_VIEW', 'PROJECT_VIEW']),
  target: z.string().max(100),
});
app.post('/api/events', rateLimit({ windowMs: 60000, limit: 30 }), async (req, res) => {
  const input = eventSchema.parse(req.body);
  const found =
    input.type === 'WORLD_VIEW'
      ? await db.worldConfiguration.findFirst({ where: { id: input.target, status: 'PUBLISHED' } })
      : await db.creativeProject.findFirst({ where: { slug: input.target, status: 'PUBLISHED' } });
  if (!found) return res.status(404).json({ error: 'Published experience not found.' });
  await db.analyticsEvent.create({ data: { ...input, userId: req.user?.id } });
  res.status(201).json({ ok: true });
});
app.get('/api/presets', requireUser, async (req, res) =>
  res.json(
    await db.materialPreset.findMany({
      where: { OR: [{ userId: req.user!.id }, { isDefault: true }] },
      orderBy: { updatedAt: 'desc' },
    }),
  ),
);
const presetSchema = z.object({ name: z.string().trim().min(1).max(100), config: configSchema });
app.post('/api/presets', requireUser, async (req, res) => {
  const input = presetSchema.parse(req.body);
  const p = await db.materialPreset.create({ data: { ...input, userId: req.user!.id } });
  await db.analyticsEvent.create({
    data: { type: 'PRESET_SAVE', target: p.id, userId: req.user!.id },
  });
  res.status(201).json(p);
});
app.patch('/api/presets/:id', requireUser, async (req, res) => {
  const input = presetSchema.parse(req.body);
  const result = await db.materialPreset.updateMany({
    where: { id: z.string().parse(req.params.id), userId: req.user!.id },
    data: input,
  });
  res
    .status(result.count ? 200 : 404)
    .json(result.count ? { ok: true } : { error: 'Preset not found.' });
});
app.delete('/api/presets/:id', requireUser, async (req, res) => {
  const result = await db.materialPreset.deleteMany({
    where: { id: z.string().parse(req.params.id), userId: req.user!.id },
  });
  res
    .status(result.count ? 200 : 404)
    .json(result.count ? { ok: true } : { error: 'Preset not found.' });
});
app.get('/api/favorites', requireUser, async (req, res) =>
  res.json(
    await db.favorite.findMany({ where: { userId: req.user!.id }, include: { world: true } }),
  ),
);
app.post('/api/favorites/:worldId', requireUser, async (req, res) => {
  const worldId = z.enum(worldIds).parse(z.string().parse(req.params.worldId));
  const f = await db.favorite.upsert({
    where: { userId_worldId: { userId: req.user!.id, worldId } },
    create: { userId: req.user!.id, worldId },
    update: {},
  });
  await db.analyticsEvent.create({
    data: { type: 'FAVORITE', target: worldId, userId: req.user!.id },
  });
  res.json(f);
});
app.delete('/api/favorites/:worldId', requireUser, async (req, res) => {
  await db.favorite.deleteMany({
    where: { userId: req.user!.id, worldId: z.string().parse(req.params.worldId) },
  });
  res.json({ ok: true });
});
app.post('/api/snapshots', requireUser, async (req, res) => {
  const input = z
    .object({
      config: configSchema,
      image: z
        .string()
        .max(7000000)
        .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/),
    })
    .parse(req.body);
  const bytes = Buffer.from(input.image.split(',')[1], 'base64');
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
    return res.status(400).json({ error: 'Invalid PNG.' });
  res.status(201).json(await db.sceneSnapshot.create({ data: { ...input, userId: req.user!.id } }));
});
app.delete('/api/snapshots/:id', requireUser, async (req, res) => {
  await db.sceneSnapshot.deleteMany({
    where: { id: z.string().parse(req.params.id), userId: req.user!.id },
  });
  res.json({ ok: true });
});
app.post('/api/inquiries', rateLimit({ windowMs: 3600000, limit: 10 }), async (req, res) => {
  const input = inquirySchema.parse(req.body);
  const q = await db.$transaction(async (tx) => {
    const inquiry = await tx.inquiry.create({ data: { ...input, userId: req.user?.id } });
    await tx.analyticsEvent.create({
      data: { type: 'INQUIRY', target: inquiry.id, userId: req.user?.id },
    });
    if (req.user)
      await tx.notification.create({
        data: {
          userId: req.user.id,
          message: 'Your project inquiry was received. We’ll respond here in your workspace.',
        },
      });
    return inquiry;
  });
  res
    .status(201)
    .json({ id: q.id, message: 'Your inquiry is on its way. Thank you for sharing your idea.' });
});
app.get('/api/workspace', requireUser, async (req, res) => {
  const userId = req.user!.id;
  const [presets, favorites, inquiries, snapshots, notifications, activity] = await Promise.all([
    db.materialPreset.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } }),
    db.favorite.findMany({ where: { userId }, include: { world: true } }),
    db.inquiry.findMany({
      where: { userId },
      include: { responses: true },
      orderBy: { createdAt: 'desc' },
    }),
    db.sceneSnapshot.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30 }),
    db.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30 }),
    db.analyticsEvent.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30 }),
  ]);
  res.json({ presets, favorites, inquiries, snapshots, notifications, activity });
});
app.patch('/api/notifications/:id', requireUser, async (req, res) => {
  await db.notification.updateMany({
    where: { id: z.string().parse(req.params.id), userId: req.user!.id },
    data: { read: true },
  });
  res.json({ ok: true });
});

// Every admin endpoint checks its own role, independent of the browser UI.
const contentRoles = permit('SUPER_ADMIN', 'CONTENT_MANAGER');
const creativeRoles = permit('SUPER_ADMIN', 'CONTENT_MANAGER', 'CREATIVE_DESIGNER');
app.use('/api/admin', requireUser);
app.get('/api/admin/stats', creativeRoles, async (_req, res) => {
  const [users, projects, views, presets, inquiries, events, groups] = await Promise.all([
    db.user.count(),
    db.creativeProject.count({ where: { status: 'PUBLISHED' } }),
    db.analyticsEvent.count({ where: { type: { in: ['WORLD_VIEW', 'PROJECT_VIEW'] } } }),
    db.materialPreset.count(),
    db.inquiry.count(),
    db.analyticsEvent.count(),
    db.analyticsEvent.groupBy({ by: ['type'], _count: true }),
  ]);
  res.json({ users, projects, views, presets, inquiries, events, groups });
});
app.get('/api/admin/projects', creativeRoles, async (_req, res) =>
  res.json(
    await db.creativeProject.findMany({
      include: { media: { include: { asset: true } } },
      orderBy: { updatedAt: 'desc' },
    }),
  ),
);
app.post('/api/admin/projects', creativeRoles, async (req, res) => {
  const p = await db.creativeProject.create({ data: projectSchema.parse(req.body) });
  await audit(req.user!.id, 'CREATE_PROJECT', p.id);
  res.status(201).json(p);
});
app.patch('/api/admin/projects/:id', creativeRoles, async (req, res) => {
  const p = await db.creativeProject.update({
    where: { id: z.string().parse(req.params.id) },
    data: projectSchema.parse(req.body),
  });
  await audit(req.user!.id, 'UPDATE_PROJECT', p.id);
  res.json(p);
});
app.delete('/api/admin/projects/:id', contentRoles, async (req, res) => {
  await db.creativeProject.delete({ where: { id: z.string().parse(req.params.id) } });
  await audit(req.user!.id, 'DELETE_PROJECT', z.string().parse(req.params.id));
  res.json({ ok: true });
});
app.post('/api/admin/projects/:id/media', creativeRoles, async (req, res) => {
  const assetId = z.string().parse(req.body.assetId);
  res.json(
    await db.projectMedia.create({ data: { projectId: z.string().parse(req.params.id), assetId } }),
  );
});
app.delete('/api/admin/project-media/:id', creativeRoles, async (req, res) => {
  await db.projectMedia.delete({ where: { id: z.string().parse(req.params.id) } });
  res.json({ ok: true });
});
app.get('/api/admin/worlds', creativeRoles, async (_req, res) =>
  res.json(await db.worldConfiguration.findMany({ orderBy: { id: 'asc' } })),
);
app.patch('/api/admin/worlds/:id', creativeRoles, async (req, res) => {
  const input = z
    .object({
      title: z.string().min(1).max(100),
      description: z.string().min(10).max(2000),
      config: configSchema,
      status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
    })
    .parse(req.body);
  const id = z.enum(worldIds).parse(z.string().parse(req.params.id));
  if (input.config.world !== id)
    return res.status(400).json({ error: 'World configuration must match its world.' });
  res.json(await db.worldConfiguration.update({ where: { id }, data: input }));
  await audit(req.user!.id, 'UPDATE_WORLD', id);
});
app.get('/api/admin/content', contentRoles, async (_req, res) =>
  res.json(await db.contentSection.findMany()),
);
app.put('/api/admin/content/:id', contentRoles, async (req, res) => {
  const id = z
    .enum(['hero', 'studio', 'services', 'contact', 'footer', 'social'])
    .parse(z.string().parse(req.params.id));
  const input = z
    .object({
      title: z.string().min(1).max(200),
      body: z.string().max(10000),
      status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
    })
    .parse(req.body);
  if (id === 'social' && input.body.trim()) {
    for (const line of input.body.split('\n').filter((v) => v.trim())) {
      const [label, url, extra] = line.split('|').map((v) => v.trim());
      if (!label || extra !== undefined || !z.url({ protocol: /^https$/ }).safeParse(url).success) {
        return res
          .status(400)
          .json({ error: 'Social links use one Label | https://example.com per line.' });
      }
    }
  }
  res.json(
    await db.contentSection.upsert({ where: { id }, update: input, create: { id, ...input } }),
  );
  await audit(req.user!.id, 'UPDATE_CONTENT', id);
});
app.get('/api/admin/inquiries', contentRoles, async (_req, res) =>
  res.json(
    await db.inquiry.findMany({ include: { responses: true }, orderBy: { createdAt: 'desc' } }),
  ),
);
app.post('/api/admin/inquiries/:id/respond', contentRoles, async (req, res) => {
  const body = z.string().min(1).max(10000).parse(req.body.body);
  const inquiry = await db.inquiry.findUniqueOrThrow({
    where: { id: z.string().parse(req.params.id) },
  });
  if (!inquiry.userId)
    return res.status(400).json({
      error:
        'This guest inquiry has no in-app account. Contact the supplied email outside the app.',
    });
  await db.$transaction([
    db.inquiryResponse.create({ data: { inquiryId: inquiry.id, authorId: req.user!.id, body } }),
    db.inquiry.update({ where: { id: inquiry.id }, data: { status: 'RESPONDED' } }),
    db.notification.create({
      data: {
        userId: inquiry.userId,
        message: `Your ${inquiry.projectType} inquiry has a new response.`,
      },
    }),
  ]);
  await audit(req.user!.id, 'RESPOND_INQUIRY', inquiry.id);
  res.json({ ok: true });
});
app.get('/api/admin/users', permit('SUPER_ADMIN'), async (_req, res) =>
  res.json((await db.user.findMany({ orderBy: { createdAt: 'desc' } })).map(publicUser)),
);
app.post('/api/admin/users', permit('SUPER_ADMIN'), async (req, res) => {
  const input = register
    .extend({ role: z.enum(['USER', 'CONTENT_MANAGER', 'CREATIVE_DESIGNER', 'SUPER_ADMIN']) })
    .parse(req.body);
  const user = await db.user.create({
    data: { ...input, password: await argon2.hash(input.password, { type: argon2.argon2id }) },
  });
  await audit(req.user!.id, 'CREATE_STAFF', user.id);
  res.status(201).json(publicUser(user));
});
app.patch('/api/admin/users/:id', permit('SUPER_ADMIN'), async (req, res) => {
  const input = z
    .object({
      name: z.string().min(2).max(100),
      role: z.enum(['USER', 'CONTENT_MANAGER', 'CREATIVE_DESIGNER', 'SUPER_ADMIN']),
      active: z.boolean(),
    })
    .parse(req.body);
  if (
    z.string().parse(req.params.id) === req.user!.id &&
    (!input.active || input.role !== 'SUPER_ADMIN')
  )
    return res
      .status(400)
      .json({ error: 'You cannot deactivate or demote your current administrator account.' });
  const user = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(184128)`;
    const target = await tx.user.findUniqueOrThrow({
      where: { id: z.string().parse(req.params.id) },
    });
    if (
      target.role === 'SUPER_ADMIN' &&
      target.active &&
      (!input.active || input.role !== 'SUPER_ADMIN') &&
      (await tx.user.count({ where: { role: 'SUPER_ADMIN', active: true } })) <= 1
    )
      throw Object.assign(new Error('Keep at least one active super administrator.'), {
        status: 400,
      });
    const u = await tx.user.update({ where: { id: target.id }, data: input });
    await tx.session.deleteMany({ where: { userId: u.id } });
    return u;
  });
  await audit(req.user!.id, 'UPDATE_USER', user.id);
  res.json(publicUser(user));
});
app.delete('/api/admin/users/:id/sessions', permit('SUPER_ADMIN'), async (req, res) => {
  await db.session.deleteMany({ where: { userId: z.string().parse(req.params.id) } });
  await audit(req.user!.id, 'REVOKE_SESSIONS', z.string().parse(req.params.id));
  res.json({ ok: true });
});
app.get('/api/admin/activity/:id', permit('SUPER_ADMIN'), async (req, res) =>
  res.json(
    await db.auditLog.findMany({
      where: { userId: z.string().parse(req.params.id) },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ),
);
app.get('/api/admin/presets', creativeRoles, async (_req, res) =>
  res.json(await db.materialPreset.findMany({ where: { isDefault: true } })),
);
app.post('/api/admin/presets', creativeRoles, async (req, res) =>
  res.status(201).json(
    await db.materialPreset.create({
      data: { ...presetSchema.parse(req.body), userId: req.user!.id, isDefault: true },
    }),
  ),
);
app.patch('/api/admin/presets/:id', creativeRoles, async (req, res) => {
  const result = await db.materialPreset.updateMany({
    where: { id: z.string().parse(req.params.id), isDefault: true },
    data: presetSchema.parse(req.body),
  });
  res
    .status(result.count ? 200 : 404)
    .json(result.count ? { ok: true } : { error: 'Default preset not found.' });
});
app.delete('/api/admin/presets/:id', creativeRoles, async (req, res) => {
  await db.materialPreset.deleteMany({
    where: { id: z.string().parse(req.params.id), isDefault: true },
  });
  res.json({ ok: true });
});
app.get('/api/admin/audit', permit('SUPER_ADMIN'), async (_req, res) =>
  res.json(
    await db.auditLog.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
  ),
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
});
const uploadDir = path.resolve('uploads');
function fileType(b: Buffer): { ext: string; mime: string } | null {
  if (b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a')
    return { ext: 'png', mime: 'image/png' };
  if (b.subarray(0, 3).toString('hex') === 'ffd8ff') return { ext: 'jpg', mime: 'image/jpeg' };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP')
    return { ext: 'webp', mime: 'image/webp' };
  if (b.toString('ascii', 4, 8) === 'ftyp') return { ext: 'mp4', mime: 'video/mp4' };
  if (b.length >= 20 && b.toString('ascii', 0, 4) === 'glTF' && b.readUInt32LE(4) === 2) {
    // Reject GLB files that can request external resources.
    try {
      const n = b.readUInt32LE(12);
      const json = JSON.parse(b.toString('utf8', 20, 20 + n));
      if (
        [...(json.buffers ?? []), ...(json.images ?? [])].some(
          (r: any) => r.uri && !r.uri.startsWith('data:'),
        )
      )
        return null;
      return { ext: 'glb', mime: 'model/gltf-binary' };
    } catch {
      return null;
    }
  }
  return null;
}
app.get('/api/admin/media', creativeRoles, async (_req, res) =>
  res.json(await db.mediaAsset.findMany({ orderBy: { createdAt: 'desc' } })),
);
app.post('/api/admin/media', creativeRoles, upload.single('file'), async (req, res) => {
  const f = req.file;
  const type = f && fileType(f.buffer);
  if (!f || !type)
    return res.status(400).json({
      error: 'Upload a valid PNG, JPEG, WebP, MP4, or self-contained GLB (25 MB maximum).',
    });
  await mkdir(uploadDir, { recursive: true });
  const filename = `${token()}.${type.ext}`;
  await writeFile(path.join(uploadDir, filename), f.buffer);
  try {
    const media = await db.mediaAsset.create({
      data: {
        filename,
        name: path.basename(f.originalname).slice(0, 200),
        mime: type.mime,
        size: f.size,
      },
    });
    await audit(req.user!.id, 'UPLOAD_MEDIA', media.id);
    res.status(201).json(media);
  } catch (e) {
    await unlink(path.join(uploadDir, filename));
    throw e;
  }
});
app.delete('/api/admin/media/:id', contentRoles, async (req, res) => {
  const asset = await db.mediaAsset.findUniqueOrThrow({
    where: { id: z.string().parse(req.params.id) },
    include: { _count: { select: { projects: true } } },
  });
  if (asset._count.projects)
    return res.status(409).json({ error: 'Remove project references before deleting this asset.' });
  await db.mediaAsset.delete({ where: { id: asset.id } });
  await unlink(path.join(uploadDir, asset.filename)).catch(() => {});
  await audit(req.user!.id, 'DELETE_MEDIA', asset.id);
  res.json({ ok: true });
});
app.get('/uploads/:filename', async (req, res) => {
  const filename = z
    .string()
    .regex(/^[a-f0-9]{64}\.(png|jpg|webp|mp4|glb)$/)
    .parse(req.params.filename);
  const asset = await db.mediaAsset.findUnique({
    where: { filename },
    include: { projects: { include: { project: { select: { status: true } } } } },
  });
  if (!asset) return res.status(404).end();
  if (!asset.projects.some((p) => p.project.status === 'PUBLISHED')) {
    await new Promise<void>((resolve, reject) =>
      authenticate(req, res, (e) => (e ? reject(e) : resolve())),
    );
    if (!req.user || req.user.role === 'USER') return res.status(403).end();
  }
  res
    .type(asset.mime)
    .set('X-Content-Type-Options', 'nosniff')
    .sendFile(path.join(uploadDir, filename));
});

app.get('/api/admin/reports', contentRoles, async (req, res) => {
  const format = z.enum(['csv', 'pdf']).parse(req.query.format);
  const groups = await db.analyticsEvent.groupBy({ by: ['type'], _count: true });
  const users = await db.user.count();
  const projects = await db.creativeProject.count({ where: { status: 'PUBLISHED' } });
  const inquiries = await db.inquiry.count();
  const rows = [
    ['Registered users', users],
    ['Published projects', projects],
    ['Inquiries', inquiries],
    ...groups.map((g) => [g.type, g._count]),
  ];
  await db.report.create({ data: { authorId: req.user!.id, format } });
  await audit(req.user!.id, 'EXPORT_REPORT', format);
  if (format === 'csv')
    return res
      .type('text/csv')
      .attachment('motionverse-report.csv')
      .send('Metric,Count\r\n' + rows.map((r) => r.join(',')).join('\r\n'));
  const doc = new PDFDocument({ size: 'A4', margin: 55, bufferPages: true });
  res.type('application/pdf').attachment('motionverse-report.pdf');
  doc.pipe(res);
  doc.fillColor('#8B5CF6').fontSize(12).text('MOTIONVERSE® / STUDIO INTELLIGENCE');
  doc.moveDown(2).fillColor('#13131D').fontSize(34).text('Beyond the numbers.');
  doc
    .fontSize(11)
    .moveDown()
    .text(`Application report • ${new Date().toISOString().slice(0, 10)} UTC`);
  doc.moveDown(3).fontSize(18).text('Contents');
  doc
    .moveDown()
    .fontSize(12)
    .text(
      '01  Platform overview ........................................ 2\n02  Recorded events ........................................... 3',
    );
  doc.addPage().fontSize(26).text('01 / Platform overview');
  doc.moveDown();
  rows.slice(0, 3).forEach((r) => {
    doc.fontSize(14).text(`${r[0]}: ${r[1]}`).moveDown();
  });
  doc
    .fontSize(10)
    .text(
      'Counts reflect stored records at export time. Views are application events, not unique people. No conversion or traffic estimates are inferred.',
    );
  doc.addPage().fontSize(26).text('02 / Recorded events');
  doc.moveDown();
  if (!groups.length) doc.fontSize(12).text('No events recorded yet.');
  const max = Math.max(1, ...groups.map((g) => g._count));
  groups.forEach((g) => {
    doc.fontSize(10).fillColor('#13131D').text(`${g.type}   ${g._count}`);
    doc.rect(55, doc.y + 3, Math.max(1, (g._count / max) * 450), 12).fill('#8B5CF6');
    doc.moveDown(2);
  });
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    doc
      .fontSize(9)
      .fillColor('#A5A3B5')
      .text(`MOTIONVERSE  /  ${i + 1} of ${range.count}`, 55, 785, { lineBreak: false });
  }
  doc.end();
});
app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
app.use('/uploads', (_req, res) => res.status(404).end());
if (process.env.NODE_ENV === 'production' || process.env.SERVE_BUILD === 'true') {
  app.use(express.static(path.resolve('dist')));
  app.get('/{*path}', async (_req, res) =>
    res.type('html').send(await readFile(path.resolve('dist/index.html'), 'utf8')),
  );
}
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof z.ZodError)
    return res
      .status(400)
      .json({ error: err.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ') });
  if (err.code === 'P2002')
    return res.status(409).json({ error: 'That email, slug, or reference already exists.' });
  if (err.code === 'P2025') return res.status(404).json({ error: 'Record not found.' });
  if (err.code === 'P2003')
    return res.status(409).json({ error: 'This record is still referenced by another record.' });
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  console.error(err.message);
  res.status(err.status ?? 503).json({
    error: err.status
      ? err.message
      : 'The service is unavailable. Check the API terminal and database connection.',
  });
});
