import Link from 'next/link';
export function PublicHeader() {
  return (
    <header>
      <div className="nav">
        <Link className="brand" href="/">
          scholara<span>✳</span>
        </Link>
        <nav aria-label="Main">
          <Link href="/scholarships">Find scholarships</Link>
        </nav>
      </div>
    </header>
  );
}
export function PublicFooter() {
  return (
    <footer>
      <div className="nav">
        <span className="brand">scholara✳</span>
        <span>
          Clear opportunities. Informed decisions. Always verify with the
          official provider.
        </span>
      </div>
    </footer>
  );
}
