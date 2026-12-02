import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { normalizeDatabaseUrl } from './utils/database-url';
export const prisma = new PrismaClient({
  datasources: {
    db: { url: normalizeDatabaseUrl(process.env.DATABASE_URL ?? '') },
  },
});
