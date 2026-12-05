'use client';

import { AnimatePresence } from 'framer-motion';
import { useEffect } from 'react';
import { Frame } from './ui/Frame';
import { AuthScreen } from './auth/AuthScreen';
import { UploadScreen } from './upload/UploadScreen';
import { ColumnMapper } from './upload/ColumnMapper';
import { StoryShell } from './story/StoryShell';
import { useAppStore } from '@/lib/store';
import { useDemoParams } from '@/lib/hooks/useDemoParams';
import { generateSampleTransactions } from '@/lib/sampleData';

export function AppFrame() {
  const entered = useAppStore((s) => s.entered);
  const status = useAppStore((s) => s.status);
  const setTransactions = useAppStore((s) => s.setTransactions);
  const signIn = useAppStore((s) => s.signIn);
  const { demo, card, ready } = useDemoParams();

  // ?demo=1 is "show me the whole thing working": sample data, no gate, and a
  // clearly fake account so the share flow is reachable too. The sign-in gate
  // on sharing is a product rule, not a security boundary — it lives entirely
  // in the browser — so a demo account costs nothing.
  useEffect(() => {
    if (ready && demo && status === 'idle') {
      signIn({ name: 'Demo User', email: 'demo@example.com' });
      setTransactions(generateSampleTransactions(), 'sample');
    }
  }, [ready, demo, status, signIn, setTransactions]);

  return (
    <Frame>
      <AnimatePresence mode="wait" initial={false}>
        {!entered ? (
          <AuthScreen key="auth" />
        ) : status === 'ready' ? (
          <StoryShell key="story" initialCard={card} />
        ) : status === 'mapping' ? (
          <ColumnMapper key="mapping" />
        ) : (
          <UploadScreen key="upload" />
        )}
      </AnimatePresence>
    </Frame>
  );
}
