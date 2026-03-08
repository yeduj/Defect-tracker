import dotenv from 'dotenv';
import app from './app.js';
import { pool } from './db.js';

dotenv.config();

const port = Number(process.env.PORT || 4000);

const server = app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
