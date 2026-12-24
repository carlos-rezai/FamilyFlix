// @vitest-environment node
//
// 90, Drive handover, Phase 3 (issue #865) and the refactor (issue #877): the
// hash a **Library folder** keeps of its **Library sheet**.
//
// - `sheetHashOf(bytes)`: the SHA-256 of a sheet's bytes, in hex.
// - `isForeignSheet(bytes, stored)`: whether a sheet of these bytes is a
//   **Foreign sheet** to a folder with that hash stored, `null` for none.

import { describe, expect, it } from 'vitest';

import { isForeignSheet, sheetHashOf } from './sheetHashOf';

describe('sheetHashOf', () => {
  it('is the SHA-256 of the bytes, in hex', () => {
    expect(sheetHashOf(Buffer.from('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });
});

describe('isForeignSheet', () => {
  const stored = sheetHashOf(Buffer.from('Title,Year\nHeat,1995'));

  it('is true of other bytes than the stored hash is of', () => {
    const bytes = Buffer.from('Title,Year\nHeat,1996');

    expect(isForeignSheet(bytes, stored)).toBe(true);
  });

  it('is false of the bytes the stored hash is of', () => {
    const bytes = Buffer.from('Title,Year\nHeat,1995');

    expect(isForeignSheet(bytes, stored)).toBe(false);
  });

  it('is false of any bytes with no hash stored', () => {
    expect(isForeignSheet(Buffer.from('Title,Year'), null)).toBe(false);
  });
});
