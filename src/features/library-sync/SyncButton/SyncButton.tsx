import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useSync } from '@/App/useSync/useSync';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import { Button } from '@/primitives';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { SyncStatus } from '../SyncStatus/SyncStatus';
import { Refusal, Root } from './SyncButton.styles';

/**
 * _Sync library_: one press starts a **Library sync**, with nothing to choose,
 * and opens its screen. With one already live it only opens it; a refused
 * start says why, under the button, and goes nowhere. Between the two is when
 * the last one was.
 */
export function SyncButton() {
  const { current, start } = useSync();
  const navigate = useNavigate();
  const { phase, run } = useDelayedBusy();
  const [refusal, setRefusal] = useState<string | null>(null);

  const press = async () => {
    setRefusal(null);
    if (!isLiveSync(current)) {
      try {
        await run(() => start({ source: 'folders' }));
      } catch (error) {
        setRefusal(
          error instanceof Error ? error.message : 'Could not start the sync.'
        );
        return;
      }
    }
    navigate('/sync', { state: { fromSettings: true } });
  };

  return (
    <Root>
      <Button label="Sync library" busy={phase} onClick={() => void press()} />
      <SyncStatus />
      {refusal === null ? null : <Refusal role="alert">{refusal}</Refusal>}
    </Root>
  );
}
