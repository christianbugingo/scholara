import { adminApi } from '@/lib/admin';
import { Editor } from '@/components/admin/editor';
import type { Scholarship } from '@scholara/shared';
export default async function Edit({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const scholarship = await adminApi<Scholarship>('/scholarships/' + id);
  return (
    <>
      <h1>Edit scholarship</h1>
      <Editor key={scholarship.id} initial={scholarship} />
    </>
  );
}
