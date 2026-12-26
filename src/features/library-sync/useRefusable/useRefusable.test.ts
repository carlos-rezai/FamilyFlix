import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useRefusable } from './useRefusable';

describe('useRefusable', () => {
  it('keeps why a press was refused, until the next press', async () => {
    const { result } = renderHook(() => useRefusable());
    expect(result.current.refusal).toBeNull();

    await act(async () =>
      result.current.press(() => Promise.reject(new Error('Not now.')))
    );
    expect(result.current).toMatchObject({
      phase: 'idle',
      refusal: 'Not now.',
    });

    await act(async () => result.current.press(() => Promise.resolve()));
    expect(result.current.refusal).toBeNull();
  });
});
