import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { getDevelopmentAdmin } from '../server/development.js';
import { worlds, defaults, demoProjects } from '../src/shared.js';
const admin = getDevelopmentAdmin();
const db = new PrismaClient();
try {
  for (const world of worlds)
    await db.worldConfiguration.upsert({
      where: { id: world.id },
      update: {},
      create: {
        id: world.id,
        title: world.title,
        description: world.description,
        config: { ...defaults, world: world.id, color: world.color },
      },
    });
  for (const project of demoProjects)
    await db.creativeProject.upsert({
      where: { slug: project.slug },
      update: {},
      create: { ...project },
    });
  for (const section of [
    {
      id: 'hero',
      title: 'Beyond the Dimensions.',
      body: 'We create at the intersection of imagination and technology. Step into a new dimension of digital experiences.',
    },
    {
      id: 'studio',
      title: 'Curiosity is our creative engine.',
      body: 'Motionverse is an independent creative technology studio exploring new possibilities in real-time 3D, motion, and digital experiences.',
    },
    {
      id: 'services',
      title: 'From an idea to another dimension.',
      body: 'Creative development · WebGL & 3D experiences · Motion design · Interactive websites · Digital experience design',
    },
    { id: 'contact', title: 'Have something in mind?', body: 'Tell us about your next dimension.' },
    {
      id: 'footer',
      title: 'Beyond the ordinary.',
      body: 'An independent exploration of art, technology, and what comes next.',
    },
  ])
    await db.contentSection.upsert({
      where: { id: section.id },
      update: {},
      create: { ...section, status: 'PUBLISHED' },
    });
  if (admin) {
    await db.user.upsert({
      where: { email: admin.email },
      update: {},
      create: {
        email: admin.email,
        name: 'Local Administrator',
        role: 'SUPER_ADMIN',
        password: await argon2.hash(admin.password, { type: argon2.argon2id }),
      },
    });
  }
  console.log('Seed complete. Existing records preserved.');
} finally {
  await db.$disconnect();
}
