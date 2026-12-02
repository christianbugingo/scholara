import { prisma } from '../db';
export const jobLockRepository = {
  acquire: (name: string, token: string) =>
    prisma.$executeRaw`INSERT INTO "JobLock" ("name","token","expiresAt") VALUES (${name},${token},NOW()+INTERVAL '15 minutes') ON CONFLICT ("name") DO UPDATE SET "token"=EXCLUDED."token", "expiresAt"=EXCLUDED."expiresAt" WHERE "JobLock"."expiresAt" < NOW()`,
  release: (name: string, token: string) =>
    prisma.jobLock.deleteMany({ where: { name, token } }),
};
