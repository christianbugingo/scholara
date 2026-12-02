import { publicDetail } from './scholarships';
import { eventRepository } from '../repositories/events';
export async function recordEvent(
  slug: string,
  type: 'VIEW' | 'OUTBOUND_CLICK',
  countryCode: string | null,
) {
  const scholarship = await publicDetail(slug);
  if (!scholarship.isSample)
    await eventRepository.create(scholarship.id, type, countryCode);
}
