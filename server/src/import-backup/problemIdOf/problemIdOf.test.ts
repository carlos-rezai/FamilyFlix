// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { problemIdOf } from './problemIdOf';

describe('problemIdOf', () => {
  it('is the same for the same kind and subject', () => {
    expect(problemIdOf('loose', 'E:/Films/Heat.mkv')).toBe(
      problemIdOf('loose', 'E:/Films/Heat.mkv')
    );
  });

  it('differs by kind and by subject, wherever the two are split', () => {
    const ids = [
      problemIdOf('loose', 'E:/Films/Heat.mkv'),
      problemIdOf('failed', 'E:/Films/Heat.mkv'),
      problemIdOf('loose', 'E:/Films/Ronin.mkv'),
      problemIdOf('no', '-rowHeat'),
      problemIdOf('no-row', 'Heat'),
    ];

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('goes into a path as it is', () => {
    expect(problemIdOf('loose', 'E:/Films/50% off?.mkv')).toMatch(
      /^[0-9a-f]+$/
    );
  });
});
