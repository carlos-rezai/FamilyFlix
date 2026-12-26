import { useState } from 'react';

import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import type { BusyPhase } from '@/types';

export interface RefusableState {
  /** The button's phase on the **Loader timing**. */
  phase: BusyPhase;
  /** Why the last press was refused, until the next press. */
  refusal: string | null;
  press: (work: () => Promise<void>) => void;
}

/** One button's press, its refusal kept to be drawn as an `alert`. */
export function useRefusable(): RefusableState {
  const { phase, run } = useDelayedBusy();
  const [refusal, setRefusal] = useState<string | null>(null);

  const press = (work: () => Promise<void>): void => {
    setRefusal(null);
    run(work).catch((error: unknown) => {
      setRefusal(error instanceof Error ? error.message : String(error));
    });
  };

  return { phase, refusal, press };
}
