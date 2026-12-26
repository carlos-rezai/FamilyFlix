import { useExit } from '../useExit/useExit';

/**
 * Whether something is still on screen: while it is open, and until its
 * **Exit** is over. For what must stand clear of a closing menu's panel.
 */
export function useStillDrawn(open: boolean): boolean {
  return useExit(open || null).shown !== null;
}
