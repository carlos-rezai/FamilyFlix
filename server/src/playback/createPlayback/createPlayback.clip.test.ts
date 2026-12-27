// @vitest-environment node
//
// 92, Moving backdrop, Phase 2: "the cut" (issue #890).
//
// `Playback.clip(video, signal)`, beside `frame`, cuts one **Backdrop clip**:
// the component the **Component slot** holds at the call, spawned in the
// background over `clipArgs(file, duration × FRAME_POINT)`, its stdout
// collected. It answers `{ kind: 'clip', clip }` only once the process exits
// `0`, and otherwise `{ kind: 'none', reason }`: `frame`'s reasons, and
// `too-short` for a video without 11 seconds after its **Frame point**. The
// process is killed at the **Clip budget** (60 s) and on the signal, and
// `aborted` is answered only once it has exited. It never rejects.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { StoredVideo } from '@/types';

import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import {
  type ScriptedProcess,
  scriptedProcess,
} from '../../test-support/scriptedProcess/scriptedProcess';
import { clipArgs } from '../clipArgs/clipArgs';
import type {
  PlaybackComponent,
  SpawnOptions,
} from '../ffmpegComponent/ffmpegComponent';
import { FRAME_POINT } from '../frameArgs/frameArgs';
import type { MediaProbe } from '../probe/probe';

import { type ClipOutcome, createPlayback } from './createPlayback';

/** What the scripted component's process does once spawned. */
type Script =
  | { kind: 'exits'; code: number | null; bytes: Buffer }
  | { kind: 'hang' }
  /** Hangs, and once killed is gone only when the test says so. */
  | { kind: 'lingers' }
  /** Writes everything, and is still running. */
  | { kind: 'unfinished'; bytes: Buffer }
  | { kind: 'stdout-error' }
  | { kind: 'spawn-throws' };

interface Spawned {
  args: string[];
  options: SpawnOptions | undefined;
}

interface ScriptedComponent extends PlaybackComponent {
  spawned: Spawned[];
  /** How many times the process that is running was killed. */
  readonly killed: number;
  /** End the process that is running, with this exit code. */
  exit(code: number | null): void;
}

const CLIP = Buffer.from('ten silent seconds');

const lasting = (durationSeconds: number): MediaProbe => ({
  container: 'matroska',
  videoCodec: 'h264',
  frameSize: { width: 1920, height: 1080 },
  audioStreams: [
    { codec: 'ac3', language: null, title: null, isDefault: false },
  ],
  durationSeconds,
});

const FILM = lasting(8100);

function scriptedComponent(
  script: Script,
  probe: () => MediaProbe | null = () => FILM
): ScriptedComponent {
  let running: ScriptedProcess | null = null;
  const component: ScriptedComponent = {
    spawned: [],
    get killed() {
      return running?.kills ?? 0;
    },
    exit: (code) => running?.exit(code),
    hardwareEncoder: 'h264_nvenc',
    decoders: () => null,
    probe,
    spawn: (args: string[], options?: SpawnOptions) => {
      component.spawned.push({ args, options });
      if (script.kind === 'spawn-throws') {
        throw new Error('spawn ENOENT');
      }
      const cut = scriptedProcess({ heldOpen: script.kind === 'lingers' });
      running = cut;
      if (script.kind === 'exits') {
        cut.stdout.end(script.bytes);
        setImmediate(() => cut.exit(script.code));
      } else if (script.kind === 'unfinished') {
        cut.stdout.end(script.bytes);
      } else if (script.kind === 'stdout-error') {
        setImmediate(() => cut.stdout.destroy(new Error('EPIPE')));
      }
      return cut;
    },
  };
  return component;
}

const cuts = () => scriptedComponent({ kind: 'exits', code: 0, bytes: CLIP });

const FOLDER_ID = 'folder-1';
/** The linked folder the rig's videos lie in. */
const ROOT_ID = 'root';
const VIDEO: StoredVideo = {
  videoPath: 'solo-2018/Solo.mkv',
  videoFolderId: ROOT_ID,
};

/** The domain over a media root holding one film, and that film's file. */
function playbackOver(
  component: PlaybackComponent | null,
  libraryFolder: string | null = null
) {
  const media = join(sandboxRoot('familyflix-clip-'), 'media');
  mkdirSync(join(media, 'solo-2018'), { recursive: true });
  const file = join(media, 'solo-2018', 'Solo.mkv');
  writeFileSync(file, 'film bytes');
  return {
    file,
    playback: createPlayback(media, fixedSlot(component), (id) =>
      id === ROOT_ID ? media : id === FOLDER_ID ? libraryFolder : null
    ),
  };
}

const live = (): AbortSignal => new AbortController().signal;

const cutWith = (component: PlaybackComponent | null): Promise<ClipOutcome> =>
  playbackOver(component).playback.clip(VIDEO, live());

async function bytesOf(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string));
  }
  return Buffer.concat(chunks);
}

/** Let every step already due run, on the real clock. */
const settleSteps = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
};

afterEach(() => {
  vi.useRealTimers();
});

describe('createPlayback.clip: a clip', () => {
  it("answers the component's output once it exits cleanly", async () => {
    const outcome = await cutWith(cuts());

    if (outcome.kind !== 'clip') throw new Error(outcome.reason);
    expect(await bytesOf(outcome.clip)).toEqual(CLIP);
  });

  it('answers nothing while the process is still running', async () => {
    const component = scriptedComponent({ kind: 'unfinished', bytes: CLIP });
    let settled = false;

    const answer = cutWith(component).then((outcome) => {
      settled = true;
      return outcome;
    });
    await settleSteps();
    expect(settled).toBe(false);

    component.exit(0);
    expect((await answer).kind).toBe('clip');
  });

  it('spawns clipArgs over the file at its Frame point', async () => {
    const component = cuts();
    const { playback, file } = playbackOver(component);

    await playback.clip(VIDEO, live());

    expect(component.spawned.map(({ args }) => args)).toEqual([
      clipArgs(file, 8100 * FRAME_POINT),
    ]);
  });

  it('is the only spawn that asks for the background', async () => {
    const component = cuts();
    const { playback, file } = playbackOver(component);

    await playback.frame(VIDEO, live());
    await playback.fitArt(Buffer.from('art'), 780, 'jpeg');
    expect(playback.stream(file).path).toBe('converted');
    await playback.clip(VIDEO, live());

    expect(
      component.spawned.map(({ options }) => options?.background === true)
    ).toEqual([false, false, false, true]);
  });
});

describe('createPlayback.clip: none before a process runs', () => {
  it('answers no-component with an empty slot', async () => {
    expect(await cutWith(null)).toEqual({
      kind: 'none',
      reason: 'no-component',
    });
  });

  it('answers missing for a video that is not there', async () => {
    const component = cuts();

    expect(
      await playbackOver(component).playback.clip(
        { videoPath: 'gone/Gone.mkv', videoFolderId: ROOT_ID },
        live()
      )
    ).toEqual({ kind: 'none', reason: 'missing' });
    expect(component.spawned).toEqual([]);
  });

  it('answers unreachable for a linked video whose Library folder is', async () => {
    const component = cuts();
    const unplugged = join(sandboxRoot('familyflix-clip-'), 'not-plugged-in');

    expect(
      await playbackOver(component, unplugged).playback.clip(
        { videoPath: 'Solo (2018)/Solo.mkv', videoFolderId: FOLDER_ID },
        live()
      )
    ).toEqual({ kind: 'none', reason: 'unreachable' });
    expect(component.spawned).toEqual([]);
  });

  it('answers no-duration when nothing says how long it runs', async () => {
    const component = scriptedComponent({ kind: 'hang' }, () => null);

    expect(await cutWith(component)).toEqual({
      kind: 'none',
      reason: 'no-duration',
    });
    expect(component.spawned).toEqual([]);
  });

  it('answers too-short without 11 seconds after the Frame point', async () => {
    const component = scriptedComponent({ kind: 'hang' }, () => lasting(16.4));

    expect(await cutWith(component)).toEqual({
      kind: 'none',
      reason: 'too-short',
    });
    expect(component.spawned).toEqual([]);
  });

  it('cuts a video with just over 11 seconds after it', async () => {
    const component = scriptedComponent(
      { kind: 'exits', code: 0, bytes: CLIP },
      () => lasting(16.6)
    );

    expect((await cutWith(component)).kind).toBe('clip');
  });

  it('answers aborted for a signal already aborted, spawning nothing', async () => {
    const component = cuts();

    expect(
      await playbackOver(component).playback.clip(VIDEO, AbortSignal.abort())
    ).toEqual({ kind: 'none', reason: 'aborted' });
    expect(component.spawned).toEqual([]);
  });
});

describe('createPlayback.clip: none once a process runs', () => {
  it('answers failed on a non-zero exit, whatever it wrote', async () => {
    const component = scriptedComponent({
      kind: 'exits',
      code: 1,
      bytes: Buffer.from('half an MP4'),
    });

    expect(await cutWith(component)).toEqual({
      kind: 'none',
      reason: 'failed',
    });
  });

  it('answers failed for a clean exit that wrote nothing', async () => {
    const component = scriptedComponent({
      kind: 'exits',
      code: 0,
      bytes: Buffer.alloc(0),
    });

    expect(await cutWith(component)).toEqual({
      kind: 'none',
      reason: 'failed',
    });
  });

  it('answers failed when its output breaks, killing the process', async () => {
    const component = scriptedComponent({ kind: 'stdout-error' });

    expect(await cutWith(component)).toEqual({
      kind: 'none',
      reason: 'failed',
    });
    expect(component.killed).toBeGreaterThan(0);
  });

  it('answers failed, never rejecting, when the spawn throws', async () => {
    await expect(
      cutWith(scriptedComponent({ kind: 'spawn-throws' }))
    ).resolves.toEqual({ kind: 'none', reason: 'failed' });
  });

  it('answers timed-out at the Clip budget (60 s), killing the process', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const component = scriptedComponent({ kind: 'hang' });
    let settled = false;

    const answer = cutWith(component).then((outcome) => {
      settled = true;
      return outcome;
    });

    await vi.advanceTimersByTimeAsync(59_000);
    expect(settled).toBe(false);
    expect(component.killed).toBe(0);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(await answer).toEqual({ kind: 'none', reason: 'timed-out' });
    expect(component.killed).toBeGreaterThan(0);
  });

  it('answers aborted only once the killed process has exited', async () => {
    const component = scriptedComponent({ kind: 'lingers' });
    const controller = new AbortController();
    let settled = false;

    const answer = playbackOver(component)
      .playback.clip(VIDEO, controller.signal)
      .then((outcome) => {
        settled = true;
        return outcome;
      });
    await settleSteps();
    expect(component.spawned).toHaveLength(1);
    controller.abort();
    await settleSteps();

    expect(component.killed).toBeGreaterThan(0);
    expect(settled).toBe(false);

    component.exit(null);
    expect(await answer).toEqual({ kind: 'none', reason: 'aborted' });
  });
});
