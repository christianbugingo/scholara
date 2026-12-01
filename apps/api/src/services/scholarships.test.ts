import { describe, expect, it, vi } from 'vitest';
vi.mock('../repositories/scholarships', () => ({
  scholarshipRepository: {
    byId: vi.fn(),
    bySlug: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));
vi.mock('./revalidate', () => ({
  revalidate: vi.fn().mockResolvedValue(true),
}));
import { scholarshipRepository as repo } from '../repositories/scholarships';
import { save, publicDetail } from './scholarships';
import { scholarshipInputSchema } from '@scholara/shared';
const input = scholarshipInputSchema.parse({
  title: 'Sample University Test Award',
  slug: 'sample-award',
  providerName: 'Sample University',
  providerType: 'UNIVERSITY',
  hostCountry: 'DE',
  hostRegion: 'EUROPE',
  degreeLevels: ['MASTER'],
  fundingType: 'FULL',
  summary: 'Fake sample scholarship for tests.',
  description: 'Fictional scholarship, not a real application opportunity.',
  englishRequirement: 'WAIVED',
  officialUrl: 'https://example.com/award',
  status: 'PUBLISHED',
});
describe('publication service', () => {
  it('rejects unsupported banner hosts before storing a listing', async () => {
    await expect(
      save({
        ...input,
        bannerImageUrl: 'https://external.example.com/banner.jpg',
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('sets publication time and deduplication key on publish', async () => {
    await save(input);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'PUBLISHED',
        publishedAt: expect.any(Date),
        dedupeKey: expect.any(String),
      }),
    );
  });
  it('does not return a draft publicly', async () => {
    vi.mocked(repo.bySlug).mockResolvedValue({ status: 'DRAFT' } as never);
    await expect(publicDetail('draft')).rejects.toMatchObject({ status: 404 });
  });
  it('returns gone for an expired published item', async () => {
    vi.mocked(repo.bySlug).mockResolvedValue({
      status: 'PUBLISHED',
      isRolling: false,
      deadline: new Date('2000-01-01'),
    } as never);
    await expect(publicDetail('expired')).rejects.toMatchObject({
      status: 410,
    });
  });
  it('invalidates link verification if the official URL changes', async () => {
    vi.mocked(repo.byId).mockResolvedValue({
      officialUrl: 'https://example.com/old',
      publishedAt: new Date(),
    } as never);
    await save(input, 'cadmin123');
    expect(repo.update).toHaveBeenCalledWith(
      'cadmin123',
      expect.objectContaining({
        linkVerifiedAt: null,
        linkCheckFailedAt: null,
      }),
    );
  });
});
