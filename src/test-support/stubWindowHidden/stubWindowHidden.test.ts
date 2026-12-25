import { describe, it, expect } from 'vitest';

import { stubWindowHidden } from './stubWindowHidden';

describe('stubWindowHidden: inside its block', () => {
  const appWindow = stubWindowHidden();

  it('hides and shows the window, announcing each', () => {
    const seen: string[] = [];
    const note = () => seen.push(document.visibilityState);
    document.addEventListener('visibilitychange', note);

    expect(document.hidden).toBe(false);
    appWindow.hide();
    expect(document.hidden).toBe(true);
    appWindow.show();
    expect(document.hidden).toBe(false);

    document.removeEventListener('visibilitychange', note);
    expect(seen).toEqual(['hidden', 'visible']);
  });
});

describe('stubWindowHidden: outside it', () => {
  it('leaves the document as jsdom has it', () => {
    expect(Object.getOwnPropertyDescriptor(document, 'hidden')).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(document, 'visibilityState')
    ).toBeUndefined();
  });
});
