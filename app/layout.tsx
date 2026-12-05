import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import './globals.css';

export const metadata: Metadata = {
  title: 'UPI Wrapped',
  description:
    'Your year in UPI, as a story. Everything is parsed in your browser — your file never leaves your device.',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#0A0A0A',
  width: 'device-width',
  initialScale: 1,
  // Deliberately no maximumScale / userScalable: locking zoom on a story UI
  // is tempting, but it fails WCAG 1.4.4 and strands anyone who needs to
  // magnify the text.
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>{children}</body>
    </html>
  );
}
