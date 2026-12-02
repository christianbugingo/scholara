import { withJobLock } from './job-lock';
import { ingest, verifyLinks } from './ingestion';
import { AppError } from '../errors';
export async function runJob(
  job: 'ingest' | 'verify-links' | 'deadline-alerts',
) {
  if (job === 'deadline-alerts')
    throw new AppError(501, 'Deadline emails are planned for Phase 4');
  return withJobLock(job, async () => {
    const signal = AbortSignal.timeout(120000);
    return job === 'ingest' ? await ingest(signal) : await verifyLinks(signal);
  });
}
