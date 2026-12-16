import { describe, it, expect } from 'vitest';
import {
  configSchema,
  defaults,
  worldIds,
  projectSchema,
  demoProjects,
  inquirySchema,
} from '../src/shared';
describe('untrusted creative inputs', () => {
  it('accepts a complete export and all five worlds', () => {
    for (const world of worldIds)
      expect(configSchema.parse({ ...defaults, world }).world).toBe(world);
  });
  it('rejects arbitrary shader code and invalid numeric values', () => {
    for (const config of [
      { ...defaults, shader: 'alert(1)' },
      { ...defaults, density: 1e9 },
      { ...defaults, metalness: -1 },
      { ...defaults, color: 'javascript:evil' },
      { ...defaults, light: Infinity },
    ])
      expect(configSchema.safeParse(config).success).toBe(false);
  });
  it('validates every seeded project as original public content', () => {
    for (const p of demoProjects) expect(projectSchema.safeParse(p).success).toBe(true);
  });
  it('requires actionable inquiry information', () => {
    expect(inquirySchema.safeParse({ name: 'A', email: 'bad', description: 'hi' }).success).toBe(
      false,
    );
  });
});
