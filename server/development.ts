import { z } from 'zod';

/** Explicit local-only provisioning; no built-in identity or password. */
export function getDevelopmentAdmin(env: NodeJS.ProcessEnv = process.env) {
  if (env.NODE_ENV === 'production' || env.SEED_DEV_ADMIN !== 'true') return null;
  const parsed = z
    .object({
      email: z.email().transform((value) => value.toLowerCase()),
      password: z.string().min(12).max(128),
    })
    .safeParse({ email: env.DEV_ADMIN_EMAIL, password: env.DEV_ADMIN_PASSWORD });
  if (!parsed.success)
    throw new Error(
      'Development seeding requires valid private DEV_ADMIN_EMAIL and DEV_ADMIN_PASSWORD (12–128 characters).',
    );
  return parsed.data;
}
