import { randomUUID } from 'node:crypto';
import { jobLockRepository as repo } from '../repositories/job-lock';
import { AppError } from '../errors';
export async function withJobLock<T>(
  name: string,
  work: () => Promise<T>,
): Promise<T> {
  const token = randomUUID();
  const acquired = await repo.acquire(name, token);
  if (!acquired) throw new AppError(409, 'Job is already running');
  try {
    return await work();
  } finally {
    await repo.release(name, token);
  }
}
