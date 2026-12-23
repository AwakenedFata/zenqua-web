'use client';

import type { ReactNode } from 'react';
import { UnderwaterBackdrop } from '../components/underwater/UnderwaterBackdrop';
import { AuthProvider } from '../lib/auth-context';

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <UnderwaterBackdrop />
      <div className="app-foreground-root">{children}</div>
    </AuthProvider>
  );
}
