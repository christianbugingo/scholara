import { prisma } from '../db';
export const adminRepository = {
  byEmail: (email: string) => prisma.adminUser.findUnique({ where: { email } }),
  byId: (id: string) =>
    prisma.adminUser.findUnique({
      where: { id },
      select: { id: true, email: true, role: true, lastLoginAt: true },
    }),
  login: (id: string) =>
    prisma.adminUser.update({
      where: { id },
      data: { lastLoginAt: new Date() },
    }),
};
