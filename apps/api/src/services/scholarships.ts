import { dedupeKey } from '../utils/dedupe';
import { deadlineState, type ScholarshipInput } from '@scholara/shared';
import { scholarshipRepository as repo } from '../repositories/scholarships';
import { AppError } from '../errors';
import { revalidate } from './revalidate';
import { config } from '../config';
export async function save(input: ScholarshipInput, id?: string) {
  if (input.bannerImageUrl) {
    const banner = new URL(input.bannerImageUrl);
    const base = config.SUPABASE_URL ? new URL(config.SUPABASE_URL) : null;
    if (
      !base ||
      banner.origin !== base.origin ||
      !banner.pathname.startsWith(
        `/storage/v1/object/public/${config.SUPABASE_STORAGE_BUCKET}/`,
      )
    )
      throw new AppError(
        400,
        'Use a banner uploaded to the configured scholarship image bucket',
      );
  }
  const previous = id ? await repo.byId(id) : null;
  if (id && !previous) throw new AppError(404, 'Scholarship not found');
  const data = {
    ...input,
    deadline: input.deadline ? new Date(input.deadline) : null,
    dedupeKey: dedupeKey(input),
    publishedAt:
      input.status === 'PUBLISHED'
        ? (previous?.publishedAt ?? new Date())
        : (previous?.publishedAt ?? null),
    ...(previous && previous.officialUrl !== input.officialUrl
      ? { linkVerifiedAt: null, linkCheckFailedAt: null }
      : {}),
  };
  const item = id ? await repo.update(id, data) : await repo.create(data);
  const cacheRefreshed = await revalidate();
  return { item, cacheRefreshed };
}
export async function remove(id: string) {
  await repo.remove(id);
  await revalidate();
}
export async function publicDetail(slug: string) {
  const item = await repo.bySlug(slug);
  if (!item || item.status !== 'PUBLISHED')
    throw new AppError(404, 'Scholarship not found');
  if (deadlineState(item) === 'gone')
    throw new AppError(410, 'This scholarship closed more than 30 days ago');
  return item;
}

export async function related(slug: string) {
  return repo.related(await publicDetail(slug));
}
