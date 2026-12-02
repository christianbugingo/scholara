'use client';
import { useEffect, useRef } from 'react';
function record(slug: string, type: 'VIEW' | 'OUTBOUND_CLICK') {
  try {
    const body = new Blob([JSON.stringify({ type })], {
      type: 'application/json',
    });
    navigator.sendBeacon(
      '/api/v1/scholarships/' + encodeURIComponent(slug) + '/events',
      body,
    );
  } catch {
    /* Analytics must never block scholarship access. */
  }
}
export function ScholarshipEngagement({ slug }: { slug: string }) {
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (recorded.current !== slug) {
      recorded.current = slug;
      record(slug, 'VIEW');
    }
  }, [slug]);
  return null;
}
export function OfficialLink({ slug, url }: { slug: string; url: string }) {
  return (
    <a
      className="button"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => record(slug, 'OUTBOUND_CLICK')}
    >
      Go to official portal ↗
    </a>
  );
}
