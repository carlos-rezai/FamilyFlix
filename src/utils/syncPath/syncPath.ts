/** How the run's screen was opened, carried as its history entry's state. */
export interface SyncOpening {
  /** From Settings: its ways back step onto that entry, not a second one. */
  fromSettings: boolean;
  /** On the **Last sync**'s review, though a cancelled run stands. */
  review: boolean;
}

/** The screen of a **Library sync** or an import, as a route. */
export function syncPath(): string {
  return '/sync';
}

/** The state a screen sends with {@link syncPath}. */
export function syncState(opening: Partial<SyncOpening>): SyncOpening {
  return { fromSettings: false, review: false, ...opening };
}

/**
 * That state read back, {@link syncState}'s mirror. A history entry outlives a
 * reload and may hold anything, so what it does not know is the plain opening.
 */
export function parseSyncState(state: unknown): SyncOpening {
  const { fromSettings, review } = (
    typeof state === 'object' && state !== null ? state : {}
  ) as Record<keyof SyncOpening, unknown>;
  return { fromSettings: fromSettings === true, review: review === true };
}
