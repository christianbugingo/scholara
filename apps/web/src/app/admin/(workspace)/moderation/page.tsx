import { adminApi } from '@/lib/admin';
import { Moderation } from '@/components/admin/moderation';
import type { Scholarship } from '@scholara/shared';
export default async function ModerationPage() {
  const items = await adminApi<Scholarship[]>('/moderation');
  return (
    <>
      <h1>Moderation queue</h1>
      <p className="muted">
        Review source links, eligibility and costs before approving.
      </p>
      <Moderation items={items} />
    </>
  );
}
