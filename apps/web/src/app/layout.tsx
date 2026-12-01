import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  metadataBase: new URL(process.env.WEB_URL ?? 'http://localhost:3000'),
  title: {
    default: 'Scholara — Funding your next chapter',
    template: '%s | Scholara',
  },
  description:
    'Scholarships as structured data. Clear eligibility, transparent costs, direct official links.',
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
