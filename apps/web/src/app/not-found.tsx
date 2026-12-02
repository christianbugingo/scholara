import Link from 'next/link';
export default function NotFound() {
  return (
    <main id="main-content" className="container">
      <h1>Opportunity unavailable</h1>
      <p>This scholarship may have closed or is no longer published.</p>
      <Link href="/">Explore scholarships →</Link>
    </main>
  );
}
