import { z } from 'zod';
export const worldIds = [
  'chromatic-core',
  'cosmic-drift',
  'digital-terrain',
  'liquid-dimension',
  'particle-universe',
] as const;
export const categories = [
  '3D Experiences',
  'Creative Development',
  'Motion Design',
  'Digital Art',
  'Interactive Websites',
  'WebGL Experiments',
];
export const worlds = [
  {
    id: worldIds[0],
    title: 'Chromatic Core',
    label: 'FORM / REFLECTION',
    description:
      'An exploration of light, metal, and the space between. Shape an iridescent sculpture with your own hands.',
    color: '#C084FC',
  },
  {
    id: worldIds[1],
    title: 'Cosmic Drift',
    label: 'SPACE / DISCOVERY',
    description:
      'Leave the familiar behind. Navigate a quiet constellation of procedural planets and distant stars.',
    color: '#22D3EE',
  },
  {
    id: worldIds[2],
    title: 'Digital Terrain',
    label: 'LANDSCAPE / FREQUENCY',
    description:
      'A landscape that never stands still. Tune the amplitude of a living geometric horizon.',
    color: '#8B5CF6',
  },
  {
    id: worldIds[3],
    title: 'Liquid Dimension',
    label: 'MATTER / MOTION',
    description:
      'Somewhere between solid and liquid. A fluid sculpture that responds to your presence.',
    color: '#F472B6',
  },
  {
    id: worldIds[4],
    title: 'Particle Universe',
    label: 'CHAOS / CONNECTION',
    description:
      'Thousands of points. Infinite possibilities. Move your pointer to bend a universe into new formations.',
    color: '#22D3EE',
  },
];
export const configSchema = z
  .object({
    world: z.enum(worldIds).default('chromatic-core'),
    geometry: z.enum(['knot', 'sphere', 'torus', 'icosahedron']).default('knot'),
    color: z
      .string()
      .regex(/^#[\da-fA-F]{6}$/)
      .default('#C084FC'),
    background: z
      .string()
      .regex(/^#[\da-fA-F]{6}$/)
      .default('#08080D'),
    metalness: z.number().min(0).max(1).default(1),
    roughness: z.number().min(0).max(1).default(0.22),
    transmission: z.number().min(0).max(1).default(0),
    emissive: z.number().min(0).max(2).default(0.08),
    light: z.number().min(0.1).max(8).default(3),
    speed: z.number().min(0).max(2).default(0.25),
    density: z.number().int().min(100).max(12000).default(2000),
    environment: z.enum(['studio', 'sunset', 'ice']).default('studio'),
    amplitude: z.number().min(0).max(2).default(0.6),
    formation: z.enum(['sphere', 'galaxy', 'wave']).default('galaxy'),
    attraction: z.boolean().default(true),
  })
  .strict();
export type SceneConfig = z.infer<typeof configSchema>;
export const defaults = configSchema.parse({});
export const projectSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  title: z.string().min(1).max(120),
  category: z.enum(categories as [string, ...string[]]),
  description: z.string().min(10).max(10000),
  process: z.string().max(10000).default(''),
  technologies: z.array(z.string().max(50)).max(20),
  color: z.string().regex(/^#[\da-fA-F]{6}$/),
  world: z.enum(worldIds),
  featured: z.boolean(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
});
export const inquirySchema = z.object({
  name: z.string().min(2).max(100),
  email: z.email().max(254),
  projectType: z.string().min(2).max(100),
  budget: z.string().min(1).max(100),
  timeline: z.string().min(1).max(100),
  description: z.string().min(20).max(10000),
});
export const demoProjects = [
  {
    slug: 'iridescent-forms',
    title: 'Iridescent Forms',
    category: '3D Experiences',
    description:
      'A study in impossible surfaces. A procedural sculpture explores the dialogue between light and material.',
    process:
      'Built from a mathematical torus knot. Environment light panels reveal shifting color as the camera moves.',
    technologies: ['Three.js', 'GLSL', 'React Three Fiber'],
    color: '#C084FC',
    world: worldIds[0],
    featured: true,
    status: 'PUBLISHED',
  },
  {
    slug: 'aether',
    title: 'Æther',
    category: 'Digital Art',
    description:
      'A quiet journey through an imagined solar system, made entirely with procedural geometry.',
    process:
      'Orbital motion and layered star distributions create a sense of depth without downloaded assets.',
    technologies: ['Three.js', 'Procedural geometry'],
    color: '#22D3EE',
    world: worldIds[1],
    featured: true,
    status: 'PUBLISHED',
  },
  {
    slug: 'synthetic-horizons',
    title: 'Synthetic Horizons',
    category: 'WebGL Experiments',
    description:
      'Sound-like waves become an ever-changing digital landscape, driven by a custom vertex shader.',
    process: 'A subdivided plane is displaced in real time using overlapping sinusoidal fields.',
    technologies: ['GLSL', 'WebGL'],
    color: '#8B5CF6',
    world: worldIds[2],
    featured: true,
    status: 'PUBLISHED',
  },
  {
    slug: 'soft-matter',
    title: 'Soft Matter',
    category: 'Motion Design',
    description:
      'An organic study of fluid motion. Pointer input shapes a shimmering, breathing surface.',
    process: 'Vertex displacement and normal reconstruction are layered onto a physical material.',
    technologies: ['Three.js', 'GLSL'],
    color: '#F472B6',
    world: worldIds[3],
    featured: false,
    status: 'PUBLISHED',
  },
];
