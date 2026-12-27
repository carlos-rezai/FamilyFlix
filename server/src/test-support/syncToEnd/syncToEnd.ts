import { expect, vi } from 'vitest';

import type { CurrentSync } from '@/types';

/**
 * One whole **Library sync** of the listed folders through the API at
 * `baseUrl`, or an **Import from spreadsheet** when given a sheet, answered
 * once it has finished. For the route suites that need the folders read,
 * before or after what they are about.
 */
export async function syncToEnd(
  baseUrl: string,
  sheetPath?: string
): Promise<CurrentSync> {
  const started = await fetch(`${baseUrl}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      sheetPath === undefined
        ? { source: 'folders' }
        : { source: 'sheet', sheetPath }
    ),
  });
  expect(started.status).toBe(201);

  return vi.waitFor(
    async () => {
      const response = await fetch(`${baseUrl}/api/sync/current`);
      expect(response.status).toBe(200);
      const run = (await response.json()) as CurrentSync;
      expect(run.phase).toBe('finished');
      return run;
    },
    { timeout: 10_000, interval: 10 }
  );
}
