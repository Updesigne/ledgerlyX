import './globals.css';
import { Providers } from './providers';
import { Shell } from '@/components/Shell';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Ledgerly — Trade Finance on X Layer',
  description: 'Two financing instruments, one trade timeline, one capital pool, every dollar accounted for on-chain.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
