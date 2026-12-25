import { useContext } from 'react';

import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';

/**
 * Whether a title's page plays its **Backdrop clip**: the household's
 * **Moving backdrop**, `true` only once the read has landed on.
 * `useQualityTags`' twin: the context rather than the throwing
 * `useDisplayPreference()`, so a screen rendered without the provider reads
 * as off, as it does before the read lands.
 */
export function useMovingBackdrop(): boolean {
  return useContext(DisplayPreferenceContext)?.movingBackdrop === true;
}
