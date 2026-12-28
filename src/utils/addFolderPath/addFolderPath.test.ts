import { describe, expect, it } from 'vitest';

import { addFolderPath } from './addFolderPath';

describe('addFolderPath', () => {
  it('names Settings, asking for its path field', () => {
    expect(addFolderPath()).toBe('/settings?add=folder');
  });
});
