import { configure } from '@testing-library/dom';
import { vi } from 'vitest';

/**
 * How long a wait lasts before it fails. Both libraries give up after 1000ms,
 * which a loaded CI runner can outlast on a passing test. A wait that is met
 * still ends at once; only one that would fail takes longer.
 */
const PATIENCE_MS = 10_000;

/**
 * A Vitest setup file (`vite.config.mts`): every `findBy*` and `waitFor` of
 * Testing Library, and every `vi.waitFor` that names no timeout of its own,
 * waits `PATIENCE_MS`. Below the suite's `testTimeout`, so a wait that fails
 * still says what it was waiting for.
 */
configure({ asyncUtilTimeout: PATIENCE_MS });

const waitFor = vi.waitFor;
vi.waitFor = (callback, options = {}) =>
  waitFor(
    callback,
    typeof options === 'number' ? options : { timeout: PATIENCE_MS, ...options }
  );
