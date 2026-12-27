import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';

import { sandboxRoot } from '../sandboxRoot/sandboxRoot';

/**
 * A **Movie form** body with its picked videos sent the way the form sends
 * them: each `video` or `episodeVideo` file is written into a fresh linked
 * folder of the API at `url`, each in a folder of its own, and travels as its
 * absolute path, `videoPath` on the body or in the `episode` field before it.
 * Every other part is as it was. For a suite about something else of a save.
 */
export async function videosByPath(
  url: string,
  body: FormData
): Promise<FormData> {
  const parts = [...body.entries()];
  if (!parts.some(([name]) => name === 'video' || name === 'episodeVideo')) {
    return body;
  }

  const folder = sandboxRoot('familyflix-picked-videos-');
  const listed = await fetch(new URL('/api/library-folders', url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: folder }),
  });
  expect(listed.status).toBe(201);

  const sent: [name: string, value: string | File][] = [];
  let picks = 0;
  let episode: [name: string, value: string | File] | undefined;
  for (const [name, value] of parts) {
    if (
      !(value instanceof File) ||
      (name !== 'video' && name !== 'episodeVideo')
    ) {
      const part: [string, string | File] = [name, value];
      sent.push(part);
      episode = name === 'episode' ? part : episode;
      continue;
    }
    picks += 1;
    const path = join(folder, `Pick ${picks}`, value.name);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, new Uint8Array(await value.arrayBuffer()));
    if (name === 'video') {
      sent.push(['videoPath', path]);
      continue;
    }
    // One the contract has no place for stays bytes, for the route to refuse.
    if (episode === undefined || !String(episode[1]).startsWith('{')) {
      sent.push([name, value]);
      continue;
    }
    episode[1] = JSON.stringify({
      ...(JSON.parse(String(episode[1])) as Record<string, unknown>),
      videoPath: path,
    });
  }

  const byPath = new FormData();
  for (const [name, value] of sent) {
    byPath.append(name, value);
  }
  return byPath;
}
