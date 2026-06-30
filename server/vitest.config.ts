import 'dotenv/config';
import { defineConfig } from 'vitest/config';

// Forward the Prisma engine paths (set in .env for restricted-network sandboxes)
// into the test environment if present; in a normal install they come from
// node_modules and these are simply undefined.
function passthrough(key: string): Record<string, string> {
  return process.env[key] ? { [key]: process.env[key] as string } : {};
}

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./test/global-setup.ts'],
    // Tests run against a dedicated SQLite file, never dev.db.
    env: {
      DATABASE_URL: 'file:./prisma/test.db',
      DISABLE_CRON: 'true',
      ...passthrough('PRISMA_QUERY_ENGINE_LIBRARY'),
      ...passthrough('PRISMA_SCHEMA_ENGINE_BINARY'),
      ...passthrough('PRISMA_CLI_QUERY_ENGINE_TYPE'),
    },
    fileParallelism: false,
  },
});
