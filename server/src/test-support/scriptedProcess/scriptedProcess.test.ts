// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { scriptedProcess } from './scriptedProcess';

/** Whether it has exited, once every step already due has run. */
async function hasExited(exited: Promise<number | null>): Promise<boolean> {
  let over = false;
  void exited.then(() => {
    over = true;
  });
  await new Promise((resolve) => setImmediate(resolve));
  return over;
}

describe('scriptedProcess', () => {
  it('runs until it is ended, with the first exit code given', async () => {
    const running = scriptedProcess();
    expect(await hasExited(running.exited)).toBe(false);

    running.exit(1);
    running.exit(0);

    expect(await running.exited).toBe(1);
  });

  it('hands on what the test writes to its stdout', async () => {
    const running = scriptedProcess();
    running.stdout.end('some bytes');

    const chunks: Buffer[] = [];
    for await (const chunk of running.stdout) {
      chunks.push(chunk as Buffer);
    }

    expect(Buffer.concat(chunks).toString()).toBe('some bytes');
  });

  it('is ended by a kill, its stdout broken off', async () => {
    const running = scriptedProcess();
    expect(running.kills).toBe(0);

    running.kill();

    expect(await running.exited).toBeNull();
    expect(running.stdout.destroyed).toBe(true);
    expect(running.kills).toBe(1);
  });

  it('held open, outlives its kill until the test ends it', async () => {
    const running = scriptedProcess({ heldOpen: true });

    running.kill();
    expect(await hasExited(running.exited)).toBe(false);
    expect(running.kills).toBe(1);

    running.exit(null);
    expect(await running.exited).toBeNull();
  });
});
