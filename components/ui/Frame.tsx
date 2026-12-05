'use client';

import type { ReactNode } from 'react';

/**
 * The 9:16 story frame. Full-bleed on mobile; on desktop a centred 420px
 * object with rounded corners, lifted off a slightly lighter backdrop.
 */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] w-full items-center justify-center bg-backdrop p-0 sm:p-6">
      <div
        className="relative flex h-[100dvh] w-full max-w-frame flex-col overflow-hidden bg-ink sm:h-[min(100dvh-3rem,760px)] sm:rounded-frame sm:border sm:hairline"
        style={{ touchAction: 'pan-y' }}
      >
        {children}
      </div>
    </main>
  );
}
