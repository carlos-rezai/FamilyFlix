import { fireEvent, screen, within } from '@testing-library/react';

import { okResponse } from '../fakeResponse/fakeResponse';

/** The **Continue Watching row**, by its region; throws when it isn't drawn. */
export const continueRow = () =>
  within(screen.getByRole('region', { name: 'Continue Watching' }));

/** Enters the **Continue edit** and presses _Remove_ on one card, by its title. */
export async function removeFromContinue(title: string): Promise<void> {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Edit Continue Watching' })
  );
  fireEvent.click(
    screen.getByRole('button', {
      name: `Remove “${title}” from Continue Watching`,
    })
  );
}

/** One write the server was sent. */
export interface SentWrite {
  url: string;
  body: unknown;
}

/** What {@link serveContinueRemoved} needs of a suite's stubbed `fetch`. */
interface FetchStub {
  mockImplementation(
    fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  ): unknown;
}

/**
 * A server that remembers whether one title is **Removed from Continue**: a
 * write is echoed and remembered, and a read answers `read` of it. Answers the
 * writes it was sent, in order, for the suite to check route and body.
 */
export function serveContinueRemoved(
  fetchStub: FetchStub,
  read: (removed: boolean) => unknown
): SentWrite[] {
  const writes: SentWrite[] = [];
  let removed = false;
  fetchStub.mockImplementation((input, init) => {
    if ((init?.method ?? 'GET').toUpperCase() === 'GET') {
      return Promise.resolve(okResponse(read(removed)));
    }
    const body = JSON.parse(String(init?.body)) as { value: boolean };
    writes.push({ url: String(input), body });
    removed = body.value;
    return Promise.resolve(okResponse(body));
  });
  return writes;
}
