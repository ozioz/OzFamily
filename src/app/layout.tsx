import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { PwaManager } from '@/components/PwaManager';
import { tr } from '@/i18n';
import { AuthProvider } from '@/lib/auth-context';
import { BudgetProvider } from '@/lib/store';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: tr.app.name,
  description: tr.app.tagline,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon-192.png?v=2', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png?v=2', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: tr.app.name,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0F766E',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className={plusJakarta.variable}>
      <body className="font-sans antialiased bg-[#F8F7F4] text-slate-900 min-h-[100dvh]">
        <AuthProvider>
          <BudgetProvider>
            <PwaManager />
            {children}
          </BudgetProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
