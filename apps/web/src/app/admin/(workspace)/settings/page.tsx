import { adminApi } from '@/lib/admin';
import { Settings } from '@/components/admin/settings';
export default async function SettingsPage() {
  const data = await adminApi<{ autoPublish: boolean }>('/settings');
  return (
    <>
      <h1>Publishing settings</h1>
      <Settings initial={data.autoPublish} />
    </>
  );
}
