'use client';

import { useEffect, useState } from 'react';

export interface DemoParams {
  /** ?demo=1 — load the sample statement straight away. */
  demo: boolean;
  /** ?card=4 — open the story on a given card (1-based). */
  card: number | null;
  ready: boolean;
}

/**
 * Read from window.location rather than useSearchParams so the page stays
 * fully static and needs no Suspense boundary.
 *
 * Only ever carries demo flags. No user data is ever put in the URL.
 */
export function useDemoParams(): DemoParams {
  const [params, setParams] = useState<DemoParams>({
    demo: false,
    card: null,
    ready: false,
  });

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const card = Number(search.get('card'));
    setParams({
      demo: search.get('demo') === '1',
      card: Number.isFinite(card) && card > 0 ? card : null,
      ready: true,
    });
  }, []);

  return params;
}
