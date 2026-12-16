import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { loadConfigFromFile } from '@prisma/config';

const require = createRequire(import.meta.url);
const consumer = createRequire(require.resolve('@prisma/config'));
const { deepmerge } = consumer('deepmerge-ts');

describe('Prisma 6 scoped advisory override', () => {
  it('uses the patched merge implementation from the actual Prisma consumer', () => {
    const left: any = {},
      right: any = {};
    left.self = left;
    right.self = right;
    const result = deepmerge(left, right);
    expect(result.self).toBe(result);
  });

  it('preserves the supported configuration shapes and callback identities', () => {
    const adapter = async () => undefined;
    const result = deepmerge(
      { experimental: { enabled: false }, tables: { external: ['one'] }, studio: { adapter } },
      {
        experimental: { enabled: true },
        tables: { external: ['two'] },
        migrations: { path: 'migrations' },
      },
    );
    expect(result).toEqual({
      experimental: { enabled: true },
      tables: { external: ['one', 'two'] },
      studio: { adapter },
      migrations: { path: 'migrations' },
    });
    expect(result.studio.adapter).toBe(adapter);
  });

  it('loads the current project with the Prisma config API', async () => {
    const result = await loadConfigFromFile({ configRoot: process.cwd() });
    expect(result.error).toBeUndefined();
    expect(result.config).toBeDefined();
  });

  it('loads a real config module through c12 and Prisma validation', async () => {
    const root = path.join(process.cwd(), '.local');
    await mkdir(root, { recursive: true });
    const directory = await mkdtemp(path.join(root, 'prisma-compat-'));
    try {
      await writeFile(
        path.join(directory, 'prisma.config.mjs'),
        `import { defineConfig } from 'prisma/config'; export default defineConfig({schema: '../../prisma/schema.prisma', migrations: {path: '../../prisma/migrations'}});`,
      );
      const result = await loadConfigFromFile({ configRoot: directory });
      expect(result.error).toBeUndefined();
      expect(result.config?.schema).toBe(path.join(process.cwd(), 'prisma', 'schema.prisma'));
      expect(result.config?.migrations?.path).toBe(
        path.join(process.cwd(), 'prisma', 'migrations'),
      );
    } finally {
      if (path.dirname(directory) !== root) throw new Error('Unexpected temporary config path.');
      await rm(directory, { recursive: true, force: true });
    }
  });
});
