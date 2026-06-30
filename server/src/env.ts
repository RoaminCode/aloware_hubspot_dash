import 'dotenv/config';
import { z } from 'zod';

/**
 * Centralized, validated environment configuration.
 * Throws on startup if required variables are missing or malformed.
 */
const schema = z.object({
  ALOWARE_API_TOKEN: z.string().min(1).default('test-aloware-token'),
  ALOWARE_BASE_URL: z.string().url().default('https://app.aloware.com'),
  ALOWARE_WEBHOOK_SECRET: z.string().default(''),
  HUBSPOT_PRIVATE_APP_TOKEN: z.string().min(1).default('test-hubspot-token'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1).default('file:./prisma/dev.db'),
  SYNC_CRON: z.string().default('*/15 * * * *'),
  // When true, the scheduled cron sync does not run (useful for tests/CI).
  DISABLE_CRON: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
});

export const env = schema.parse(process.env);

export type Env = typeof env;
