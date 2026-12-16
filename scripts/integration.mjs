import 'dotenv/config';
import { spawn } from 'node:child_process';
const child = spawn(process.execPath, ['node_modules/vitest/vitest.mjs', 'run'], {
  stdio: 'inherit',
  env: { ...process.env, TEST_DATABASE: 'true' },
});
child.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
