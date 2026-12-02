import Link from 'next/link';
export function PublicHeader() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header>
        <div className="nav">
          <Link prefetch={false} className="brand" href="/">
            scholara<span>✳</span>
          </Link>
          <nav aria-label="Main">
            <Link prefetch={false} href="/scholarships">
              Find scholarships
            </Link>
            <Link prefetch={false} href="/about">
              How we verify
            </Link>
          </nav>
        </div>
      </header>
    </>
  );
}
export function PublicFooter() {
  return (
    <>
      <aside className="ad-reservation" aria-hidden="true" />
      <footer>
        <div className="nav">
          <span className="brand">scholara✳</span>
          <span>Clear opportunities. Informed decisions.</span>
          <Link prefetch={false} href="/about">
            About &amp; how we verify
          </Link>
        </div>
      </footer>
    </>
  );
}
