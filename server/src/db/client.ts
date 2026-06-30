import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

/**
 * Single shared Prisma client. Reused across modules so we don't exhaust
 * SQLite connections during concurrent syncs and requests.
 */
export const prisma = new PrismaClient();

export type { Prisma } from '@prisma/client';
