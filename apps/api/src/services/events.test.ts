import { beforeEach, describe, it, expect, vi } from 'vitest';
vi.mock('./scholarships', () => ({ publicDetail: vi.fn() }));
vi.mock('../repositories/events', () => ({
  eventRepository: { create: vi.fn() },
}));
import { publicDetail } from './scholarships';
import { eventRepository } from '../repositories/events';
import { recordEvent } from './events';
beforeEach(() => vi.clearAllMocks());
describe('anonymous scholarship events', () => {
  it('stores only scholarship, event type and coarse country', async () => {
    vi.mocked(publicDetail).mockResolvedValue({
      id: 'test-id',
      isSample: false,
    } as never);
    await recordEvent('test', 'VIEW', 'NG');
    expect(eventRepository.create).toHaveBeenCalledWith(
      'test-id',
      'VIEW',
      'NG',
    );
  });
  it('does not count fake samples', async () => {
    vi.mocked(publicDetail).mockResolvedValue({
      id: 'test-id',
      isSample: true,
    } as never);
    await recordEvent('test', 'OUTBOUND_CLICK', null);
    expect(eventRepository.create).not.toHaveBeenCalled();
  });
  it('does not record an unpublished or expired item', async () => {
    vi.mocked(publicDetail).mockRejectedValue(new Error('unavailable'));
    await expect(recordEvent('test', 'VIEW', null)).rejects.toThrow(
      'unavailable',
    );
    expect(eventRepository.create).not.toHaveBeenCalled();
  });
});
