import { PublicHeader, PublicFooter } from '@/components/public-shell';
export const metadata = {
  title: 'About & how we verify scholarships',
  description:
    'Understand Scholara’s official-source checks, financial transparency and verification labels.',
  alternates: { canonical: '/about' },
  openGraph: {
    title: 'How Scholara verifies scholarships',
    description:
      'Direct official portals, honest unknowns and transparent costs.',
    url: '/about',
  },
  twitter: { card: 'summary', title: 'How Scholara verifies scholarships' },
};
export default function About() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="container detail prose">
        <h1 className="page-title">Opportunity, with the facts in view.</h1>
        <p>
          Scholara organizes scholarship information for African and
          international students. We show the official provider’s application
          link, eligibility details and known costs so you can make an informed
          decision.
        </p>
        <h2>What “verified” means</h2>
        <p>
          A verified official link has a recorded successful link check. The
          date shows when it was checked. This confirms the link was reachable
          at that time; it is not an endorsement, guarantee of funding or
          promise that requirements cannot change. An unverified link is clearly
          labeled.
        </p>
        <h2>Official sources first</h2>
        <p>
          Use the university, government or organization’s official portal to
          confirm eligibility, deadlines and required documents before applying.
          Never pay someone who promises a scholarship award.
        </p>
        <h2>Known costs, honest unknowns</h2>
        <p>
          We separate covered items from visa fees, flights, application fees,
          insurance and other out-of-pocket costs. Missing information is “Not
          specified,” never zero or free.
        </p>
        <h2>Sample listings</h2>
        <p>
          Any item labeled “Sample listing” is fictional demonstration data. It
          is not an application opportunity and is excluded from our sitemap and
          search indexing.
        </p>
        <h2>Closed applications</h2>
        <p>
          Closed listings remain available for reference for 30 days, clearly
          marked “Applications closed.” They then return a gone response.
          Discovery results hide expired applications by default.
        </p>
        <h2>Your privacy</h2>
        <p>
          Your document checklist stays in this browser. Anonymous view and
          official-link click counts contain no IP address or user identifier.
        </p>
      </main>
      <PublicFooter />
    </>
  );
}
