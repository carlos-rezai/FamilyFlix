// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { sheetHashOf } from './sheetHashOf';

describe('sheetHashOf', () => {
  it('is the SHA-256 of the bytes, in hex', () => {
    expect(sheetHashOf(Buffer.from('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });
});
