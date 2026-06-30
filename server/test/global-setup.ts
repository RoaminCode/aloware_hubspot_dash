import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

/**
 * Create a fresh test database and apply migrations before the suite runs.
 * Uses a separate file so tests never touch dev data.
 */
export default function setup() {
  const DATABASE_URL = 'file:./prisma/test.db';
  rmSync('./prisma/test.db', { force: true });
  rmSync('./prisma/test.db-journal', { force: true });
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL },
  });
}
