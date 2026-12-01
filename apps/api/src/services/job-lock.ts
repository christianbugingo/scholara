import { randomUUID } from 'node:crypto';
import { prisma } from '../db';
import { AppError } from '../errors';
export async function withJobLock<T>(
  name: string,
  work: () => Promise<T>,
): Promise<T> {
  const token = randomUUID();
  const acquired =
    await prisma.$executeRaw`INSERT INTO "JobLock" ("name","token","expiresAt") VALUES (${name},${token},NOW()+INTERVAL '15 minutes') ON CONFLICT ("name") DO UPDATE SET "token"=EXCLUDED."token", "expiresAt"=EXCLUDED."expiresAt" WHERE "JobLock"."expiresAt" < NOW()`;
  if (!acquired) throw new AppError(409, 'Job is already running');
  try {
    return await work();
  } finally {
    await prisma.jobLock.deleteMany({ where: { name, token } });
  }
}
