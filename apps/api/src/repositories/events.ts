import { prisma } from '../db';
export const eventRepository = {
  create: (
    scholarshipId: string,
    type: 'VIEW' | 'OUTBOUND_CLICK',
    countryCode: string | null,
  ) =>
    prisma.scholarshipEvent.create({
      data: { scholarshipId, type, countryCode },
    }),
};
