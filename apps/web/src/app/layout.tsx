import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { AppProviders } from './providers';

export const metadata: Metadata = {
  title: {
    default: 'ZenQua — Pantau dan Hemat Air Rumah Tangga',
    template: '%s — ZenQua',
  },
  description:
    'Catat angka meteran air rumah Anda, pahami pemakaian harian secara transparan, dan deteksi pemakaian tidak biasa lebih awal.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" data-scroll-behavior="smooth">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
