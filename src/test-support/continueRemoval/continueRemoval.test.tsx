import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useState } from 'react';

import {
  continueRow,
  removeFromContinue,
  serveContinueRemoved,
} from './continueRemoval';

/** The least the helpers reach for: a named region, its Edit and a _Remove_. */
function Row({ onRemove }: { onRemove: (title: string) => void }) {
  const [editing, setEditing] = useState(false);
  return (
    <section aria-label="Continue Watching">
      <button
        type="button"
        aria-label="Edit Continue Watching"
        onClick={() => setEditing(true)}
      />
      {['Alpha', 'Bravo'].map((title) => (
        <div key={title}>
          {title}
          {editing && (
            <button
              type="button"
              aria-label={`Remove “${title}” from Continue Watching`}
              onClick={() => onRemove(title)}
            />
          )}
        </div>
      ))}
    </section>
  );
}

describe('continueRow', () => {
  it('reads inside the row alone', () => {
    render(
      <>
        <p>Alpha elsewhere</p>
        <Row onRemove={vi.fn()} />
      </>
    );

    expect(continueRow().getByText('Alpha')).toBeDefined();
    expect(continueRow().queryByText('Alpha elsewhere')).toBeNull();
  });

  it('throws when the row isn’t drawn', () => {
    render(<p>Nothing here</p>);

    expect(() => continueRow()).toThrow();
  });
});

describe('removeFromContinue', () => {
  it('enters the edit and presses the named card’s Remove, once', async () => {
    const onRemove = vi.fn();
    render(<Row onRemove={onRemove} />);
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();

    await removeFromContinue('Bravo');

    expect(onRemove).toHaveBeenCalledExactlyOnceWith('Bravo');
  });
});

describe('serveContinueRemoved', () => {
  const post = (value: boolean) => ({
    method: 'POST',
    body: JSON.stringify({ value }),
  });

  it('echoes a write, remembers it for the reads after, and keeps it', async () => {
    const fetchStub =
      vi.fn<
        (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
      >();
    const writes = serveContinueRemoved(fetchStub, (removed) => ({ removed }));
    const read = async () => (await fetchStub('/api/home')).json();

    expect(await read()).toEqual({ removed: false });

    const answer = await fetchStub('/api/movies/m1/x', post(true));
    expect(await answer.json()).toEqual({ value: true });
    expect(await read()).toEqual({ removed: true });

    await fetchStub('/api/movies/m1/x', post(false));
    expect(await read()).toEqual({ removed: false });
    expect(writes).toEqual([
      { url: '/api/movies/m1/x', body: { value: true } },
      { url: '/api/movies/m1/x', body: { value: false } },
    ]);
  });
});
