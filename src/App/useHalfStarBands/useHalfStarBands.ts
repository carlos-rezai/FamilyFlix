import { useContext } from 'react';

import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';

/**
 * The household's **Half-star bands** as the Rating pill reads it: `null`
 * until the settings read lands (so the pill can wait for it), the stored
 * value after. The context rather than the throwing `useDisplayPreference()`,
 * so a screen rendered without the provider reads as not landed.
 */
export function useHalfStarBands(): boolean | null {
  return useContext(DisplayPreferenceContext)?.halfStarBands ?? null;
}
