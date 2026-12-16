import 'dotenv/config';
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';
if (process.env.NODE_ENV === 'production')
  throw new Error('The embedded database is a local development tool only.');
if (!process.env.DATABASE_URL) throw new Error('Set a private DATABASE_URL before starting local PostgreSQL.');
const url = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1'].includes(url.hostname))
  throw new Error('Embedded PostgreSQL requires a loopback DATABASE_URL.');
const databaseDir = path.resolve('.local/postgres');
const pg = new EmbeddedPostgres({
  databaseDir,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  port: Number(url.port || 5432),
  persistent: true,
  autoRehydrateSymlinks: true,
  authMethod: 'scram-sha-256',
  postgresFlags: ['-h', '127.0.0.1'],
  onLog: () => {},
  onError: (m) => {
    if (String(m).includes('FATAL')) console.error(m);
  },
});
if (!existsSync(path.join(databaseDir, 'PG_VERSION'))) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
const name = url.pathname.slice(1);
if (!/^[a-zA-Z0-9_]+$/.test(name)) throw new Error('Invalid database name.');
const result = await client.query('SELECT 1 FROM pg_database WHERE datname=$1', [name]);
if (!result.rowCount) await pg.createDatabase(name);
await client.end();
console.log(`Local PostgreSQL ready on 127.0.0.1:${url.port || 5432}. Keep this terminal open.`);
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await pg.stop();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 60000);
