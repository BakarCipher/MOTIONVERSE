import 'dotenv/config';
import { app } from './app.js';
const server = app.listen(Number(process.env.PORT ?? 3001), '0.0.0.0', () =>
  console.log(`Motionverse API: http://127.0.0.1:${process.env.PORT ?? 3001}`),
);
process.on('SIGTERM', () => server.close());
