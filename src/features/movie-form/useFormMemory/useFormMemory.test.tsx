import { StrictMode, type ReactNode } from 'react';
import { act, render, waitFor } from '@testing-library/react';
import {
  BrowserRouter,
  MemoryRouter,
  Route,
  Routes,
  useNavigate,
  type NavigateFunction,
} from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { DRAFTS_HELD, useFormMemory, type FormMemory } from './useFormMemory';
import type { FormDraft } from './useFormMemory';

/**
 * The **Form memory** alone (issue #928): what `App.formMemory` cannot show in
 * a `MemoryRouter`, which has no place in the history to tell Back from Forward
 * by, and what no walk reaches: strict mode, a deep link's `forget`, and the
 * most it holds.
 */

const draft = (title: string): FormDraft => ({
  values: {
    title,
    year: '',
    director: '',
    cast: '',
    description: '',
    genres: [],
    rating: null,
    video: null,
    poster: null,
    backdrop: null,
    subtitles: [],
  },
  episodes: [],
  seasonPosters: {},
  removedVideo: null,
  videoRefused: false,
  episodeRefused: false,
});

/** The memory of the form drawn, `null` on any other screen. */
let memory: FormMemory | null;
let navigate: NavigateFunction;

function Form() {
  const held = useFormMemory();
  memory = held;
  return null;
}

function Elsewhere() {
  memory = null;
  return null;
}

function Screens() {
  navigate = useNavigate();
  return (
    <Routes>
      <Route path="/edit" element={<Form />} />
      <Route path="*" element={<Elsewhere />} />
    </Routes>
  );
}

const form = (): FormMemory => {
  if (memory === null) throw new Error('the form is not drawn');
  return memory;
};
const go = (to: string) => act(async () => navigate(to));
const heldTitle = () => form().held?.values.title ?? null;

/** One step through the history, and the screen it lands on. */
async function step(by: 1 | -1, onForm: boolean) {
  await act(async () => navigate(by));
  await waitFor(() => expect(memory !== null).toBe(onForm));
}

// A place the last test left would be read by a `MemoryRouter`, which has none.
beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('useFormMemory, in a browser’s history', () => {
  const open = async (around: (app: ReactNode) => ReactNode = (app) => app) => {
    render(
      around(
        <BrowserRouter>
          <Screens />
        </BrowserRouter>
      )
    );
    await go('/edit');
  };

  it('starts a new visit with nothing', async () => {
    await open();

    expect(form().held).toBeNull();
  });

  it('keeps the draft over a link and Back, and over Forward and Back', async () => {
    await open();
    form().keep(draft('Kept'));

    await go('/settings');
    await step(-1, true);
    expect(heldTitle()).toBe('Kept');

    await step(1, false);
    await step(-1, true);
    expect(heldTitle()).toBe('Kept');
  });

  it('lets the draft go with a step Back out of the form', async () => {
    await open();
    form().keep(draft('Left'));

    await step(-1, false);
    await step(1, true);

    expect(form().held).toBeNull();
  });

  it('keeps it through strict mode’s rehearsed unmount', async () => {
    await open((app) => <StrictMode>{app}</StrictMode>);
    act(() => form().keep(draft('Kept')));

    await go('/settings');
    await step(-1, true);
    expect(heldTitle()).toBe('Kept');

    await go('/settings');
    await step(-1, true);
    expect(heldTitle()).toBe('Kept');
  });
});

describe('useFormMemory, forgetting', () => {
  const open = () =>
    render(
      <MemoryRouter initialEntries={['/edit']}>
        <Screens />
      </MemoryRouter>
    );

  it('forgets though the way out is a link, and keeps nothing after', async () => {
    open();
    form().keep(draft('Saved'));

    form().forget();
    form().keep(draft('Saved, and drawn once more'));
    await go('/movie/heat');
    await step(-1, true);

    expect(form().held).toBeNull();
  });

  it('forgets from a form already left, as a late save does', async () => {
    open();
    const left = form();
    left.keep(draft('Saved late'));
    await go('/settings');

    left.forget();
    await step(-1, true);

    expect(form().held).toBeNull();
  });

  it('holds only so many, the longest untouched let go', async () => {
    open();
    for (let visit = 0; visit <= DRAFTS_HELD; visit += 1) {
      form().keep(draft(`Draft ${visit}`));
      await go('/settings');
      if (visit < DRAFTS_HELD) await go('/edit');
    }

    for (let visit = DRAFTS_HELD; visit > 0; visit -= 1) {
      await step(-1, true);
      expect(heldTitle()).toBe(`Draft ${visit}`);
      await step(-1, false);
    }
    await step(-1, true);
    expect(form().held).toBeNull();
  });
});
