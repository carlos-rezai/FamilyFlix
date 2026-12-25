import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';

import type {
  Cue,
  PlaybackCapabilities,
  PlaybackRead,
  StoredVideo,
  VideoQuality,
} from '@/types';

import { capabilities } from '../capabilities/capabilities';
import {
  choosePlaybackPath,
  type ComponentAvailability,
  type PlaybackDecision,
} from '../choosePlaybackPath/choosePlaybackPath';
import type {
  ComponentSlot,
  IncomingComponent,
  RemoveOutcome,
} from '../componentSlot/componentSlot';
import type {
  PlaybackComponent,
  PlaybackProcess,
} from '../ffmpegComponent/ffmpegComponent';
import {
  CLIP_FADE_SECONDS,
  CLIP_SECONDS,
  clipArgs,
} from '../clipArgs/clipArgs';
import { type ArtFormat, fitArgs } from '../fitArgs/fitArgs';
import { FRAME_POINT, frameArgs } from '../frameArgs/frameArgs';
import { audioTracks } from '../audioTracks/audioTracks';
import { mediaDuration } from '../mediaDuration/mediaDuration';
import { readableFolderSync } from '../../media/readableFolder/readableFolder';
import { linkedVideoPath } from '../linkedVideoPath/linkedVideoPath';
import { mediaFilePath } from '../mediaFilePath/mediaFilePath';
import { parseSubtitle } from '../parseSubtitle/parseSubtitle';
import type { MediaProbe } from '../probe/probe';
import { qualityOf } from '../qualityOf/qualityOf';

/**
 * The file behind a {@link StoredVideo}, or why there is none: `missing` for a
 * path that escaped its root, a file not there or a folder the library does not
 * list; `unreachable` for a Library folder that is listed but does not read as
 * `readable` — the route's `503`, read afresh on every call.
 */
export type VideoFile =
  | { kind: 'file'; file: string }
  | { kind: 'missing' }
  | { kind: 'unreachable' };

/** The path of a listed **Library folder** by its id, or `null` for none. */
export type LibraryFolderPath = (id: string) => string | null;

/**
 * What to do with a film's bytes: send the file as it is, read them off a
 * conversion, or neither.
 *
 * The plan rather than the argv is what leaves the domain. The route needs to
 * know which of three answers it is giving — a 200 of the file, a 200 of a live
 * stream, or a 415 — and nothing more about FFmpeg than that, which is what
 * keeps the format policy in one function and the HTTP in one file.
 */
export type StreamPlan =
  | { path: 'direct' }
  | { path: 'converted'; conversion: PlaybackProcess }
  | { path: 'cannot-play' }
  | { path: 'past-end' }
  | { path: 'no-track' };

/**
 * What the API layer can ask the playback domain for.
 *
 * Three questions about the film's own bytes, two about a **Subtitle**'s, and
 * one about the machine.
 * The **Playback component** lives behind this object rather than beside it,
 * which is what lets a route test hand the router a component that never spawns
 * a binary — and what keeps every route ignorant of there being an FFmpeg.
 *
 * Both pairs are split the same way — resolve a stored path, then read the file
 * that came back — so the containment check lives in exactly one place and
 * every route that opens a file reaches it through a resolver.
 */
export interface Playback {
  /**
   * The absolute file behind a row's {@link StoredVideo} — under the managed
   * media directory for a Stored path, under its Library folder for a Linked
   * video — or why there is nothing to send. A value, never a throw, and no
   * caller learns there are two roots.
   */
  videoFile(video: StoredVideo): VideoFile;

  /**
   * What the player is told before a byte arrives: which path the film takes,
   * how long it runs, and the **Audio tracks** it offers, each with its own
   * path. `null` when the file will not say how long it is,
   * which is the one thing the read exists to answer.
   *
   * It takes an **already-resolved** absolute file rather than a stored path,
   * so that the containment check lives in exactly one place and every route
   * that opens a file reaches it through {@link videoFile}. A second method
   * that resolved its own path would be a second place for that rule to be
   * forgotten.
   *
   * The path is whatever `choosePlaybackPath` answered for this file on this
   * machine, decided fresh every time and stored nowhere: installing a better
   * component makes old films play with no re-import and no schema change.
   *
   * **There is always an answer for a file that is there.** A film nothing can
   * decode is `cannot-play` with no duration, which is a different sentence
   * from the 404 a missing file gets — one says the disc is gone, the other
   * says this build cannot read it, and the two have different remedies.
   */
  read(file: string): PlaybackRead;

  /**
   * How long the film in an already-resolved file runs, in seconds, and its
   * rung of the **Quality ladder**, from one probe: the duration falls back to
   * the container's own `moov`/`mvhd` when there is no component or the probe
   * cannot say; the quality has no fallback.
   *
   * It is a method of its own rather than {@link read}'s `durationSeconds`
   * because a film this build cannot decode is `cannot-play` with a nought on
   * it, yet it still has a length and a picture size the catalogue may know.
   *
   * **`null` rather than nought when nothing can answer.** A component that
   * throws rather than answers is a component that answered nothing, and costs
   * the caller only the probe: the header is still there to read.
   */
  measure(file: string): VideoMeasure;

  /**
   * What to do with an already-resolved file's bytes — the same decision
   * {@link read} answered, made again from the file rather than remembered
   * from it, because a decision cached between two requests is the beginning
   * of a decision cached between two runs.
   *
   * `offsetSeconds` is the **Stream offset** the film is wanted from, which
   * only a converting path has any use for: **Direct play** seeks by byte
   * range, and a file that started being sent from the middle because of one
   * would be a film that skips its own opening.
   *
   * A second the film does not have is `past-end` rather than a conversion:
   * `-ss` past the end of a film starts a process that reads to the end, writes
   * no frames, and never exits on its own. The film's very last second is not
   * past it — a **Scrubber** dragged to the far end asks for exactly the
   * duration, and refusing that would break the commonest scrub there is.
   *
   * `audioTrack` is the **Audio track index**, 0 when none is named; an index
   * the file lacks is `no-track`, with nothing spawned.
   */
  stream(file: string, offsetSeconds?: number, audioTrack?: number): StreamPlan;

  /**
   * The absolute file behind a **Subtitle**'s stored path, or `null` when there
   * is nothing to open — the same containment rule {@link videoFile} applies,
   * on a row from a different table, because a subtitles table is not trusted
   * any further than a video path is.
   */
  subtitleFile(storedPath: string): string | null;

  /**
   * The **Cue list** an already-resolved subtitle file parses to, in **Absolute
   * position** seconds, with nothing in it saying which of the four formats the
   * file was.
   *
   * A file that will not parse is an **empty list**, never a throw. The row was
   * there and the file was there, so there is nothing missing to report: the
   * film plays on with no subtitles, and a malformed `.ass` stays
   * distinguishable from a deleted one.
   */
  cues(file: string): Cue[];

  /**
   * The **Codec report**, assembled from both halves of the slot: the rows
   * `capabilities` reads off the live component, and the **Component info**
   * the slot says about it — over the component this domain resolves through
   * and no other, so what Settings lists and what pressing Play does cannot
   * disagree.
   *
   * Nothing is memoised: the slot is asked afresh on every read, so the day
   * the live component is replaced the next read describes the new one.
   */
  capabilities(): PlaybackCapabilities;

  /**
   * Begin a **Playback component upload**: the **Incoming component** the
   * slot stages it in.
   *
   * Deliberately thin over the slot. The upload route reaches the **Component
   * slot** through the `playback` the router already holds, so nothing new is
   * injected into `createApiRouter` and no route learns there is a staging
   * directory behind any of it — which is also what keeps the component the
   * report describes and the component pressing Play converts through the same
   * one.
   */
  receiveComponent(): IncomingComponent;

  /**
   * Take the **Uploaded component** back out, the slot falling back to the
   * **Default component** underneath it.
   *
   * As thin as its inverse, and for the same reason: the slot decides whether
   * there was anything to take back and whether a conversion is holding it
   * open, and the route maps that reason to a status. Nothing is memoised
   * here either, so the report the route echoes afterwards is the slot read
   * afresh — which is what lets the screen redraw from the echo alone.
   */
  removeComponent(): RemoveOutcome;

  /**
   * One picture out of a row's video, as a JPEG stream: the file through
   * {@link videoFile}, its length through {@link measure}, and the component
   * the slot holds at the call spawned over `frameArgs` at the **Frame
   * point**. The bytes are collected before answering, so a stream handed
   * back is a whole picture.
   *
   * `{ kind: 'none', reason }` in every case with no picture — no component,
   * a `missing` or `unreachable` video, no duration, the **Frame budget**
   * spent, the signal aborted, or a grab that ran and gave nothing — killing
   * the process wherever one runs. It never rejects (`derivedVideoFacts`'s
   * rule).
   */
  frame(video: StoredVideo, signal: AbortSignal): Promise<FrameOutcome>;

  /**
   * One **Backdrop clip** cut from a row's video, as an MP4 stream: resolved
   * and measured as {@link frame} does, the component spawned in the
   * background over `clipArgs` at the **Frame point**. The bytes are collected
   * before answering, and are a clip only once the process exits `0`.
   *
   * `{ kind: 'none', reason }` otherwise: `frame`'s reasons, and `too-short`
   * for a video that ends before the clip and its fade would. A process that
   * was started has always exited before the answer, so an `aborted` cut holds
   * neither the component nor the video open. It never rejects.
   */
  clip(video: StoredVideo, signal: AbortSignal): Promise<ClipOutcome>;

  /**
   * One picture fitted to `width`, written back in its own `format`: the
   * component the slot holds at the call spawned over `fitArgs`, the picture
   * on its stdin, its stdout collected. `fitted` once the process exits `0`;
   * otherwise `none` with its reason, the process killed past the **Fit
   * budget**. A `none` means the caller keeps the picture as it is. It never
   * rejects.
   */
  fitArt(
    picture: Buffer,
    width: number,
    format: ArtFormat
  ): Promise<FitOutcome>;
}

/** Why a {@link Playback.fitArt} answered no fitted picture. */
export type NoFitReason = 'no-component' | 'failed' | 'timed-out';

/** A fitted picture, or the reason there is none. */
export type FitOutcome =
  | { kind: 'fitted'; picture: Buffer }
  | { kind: 'none'; reason: NoFitReason };

/**
 * What {@link Playback.measure} learns about a film from one probe: how long
 * it runs, and its rung of the **Quality ladder**, each `null` when nothing
 * on this machine can say.
 */
export interface VideoMeasure {
  durationSeconds: number | null;
  quality: VideoQuality | null;
}

/** Why a {@link Playback.frame} answered no picture. */
export type NoFrameReason =
  | 'no-component'
  | 'missing'
  | 'unreachable'
  | 'no-duration'
  | 'timed-out'
  | 'aborted'
  | 'failed';

/** A **Frame still**'s picture, or the reason there is none. */
export type FrameOutcome =
  | { kind: 'frame'; picture: Readable }
  | { kind: 'none'; reason: NoFrameReason };

/** Why a {@link Playback.clip} answered no clip. */
export type NoClipReason = NoFrameReason | 'too-short';

/** A **Backdrop clip**'s bytes, or the reason there are none. */
export type ClipOutcome =
  | { kind: 'clip'; clip: Readable }
  | { kind: 'none'; reason: NoClipReason };

/**
 * A video opened to be read by the component: which one, over which file, and
 * how long it runs; or the reason there is nothing to read.
 */
type OpenedVideo =
  | {
      kind: 'opened';
      component: PlaybackComponent;
      file: string;
      durationSeconds: number;
    }
  | { kind: 'none'; reason: Exclude<NoFrameReason, 'timed-out' | 'failed'> };

/**
 * The **Frame budget**: how long one picture may take before its process is
 * killed. Input seeking makes a grab a second or two; a stalled share or a
 * damaged file is what this is for.
 */
const FRAME_BUDGET_MS = 20_000;

/**
 * The **Fit budget**: how long one fit may take before its process is killed.
 */
const FIT_BUDGET_MS = 10_000;

/**
 * The **Clip budget**: how long one cut may take before its process is killed.
 */
const CLIP_BUDGET_MS = 60_000;

/**
 * A fit's stdout collected whole, answered once the process exits: `fitted`
 * on `0`, `failed` on any other exit or an error, `timed-out` at the budget,
 * the process killed.
 */
function collectFit(fit: PlaybackProcess): Promise<FitOutcome> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let settled = false;

    const settle = (outcome: FitOutcome): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      if (outcome.kind === 'none') {
        fit.kill();
      }
      resolve(outcome);
    };
    const timer = setTimeout(
      () => settle({ kind: 'none', reason: 'timed-out' }),
      FIT_BUDGET_MS
    );
    const ended = new Promise<void>((done) => {
      fit.stdout.on('end', done);
      fit.stdout.on('close', done);
      fit.stdout.on('error', done);
    });

    fit.stdout.on('data', (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    void Promise.all([fit.exited, ended]).then(([code]) => {
      const bytes = Buffer.concat(chunks);
      settle(
        code === 0 && bytes.length > 0
          ? { kind: 'fitted', picture: bytes }
          : { kind: 'none', reason: 'failed' }
      );
    });
  });
}

/**
 * A grab's stdout collected whole as a `frame`, or `none` with its reason —
 * `failed` for an empty one or an error, `timed-out` at the budget, `aborted`
 * on the signal — the process killed on every `none`.
 */
function collectFrame(
  conversion: PlaybackProcess,
  signal: AbortSignal
): Promise<FrameOutcome> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let settled = false;

    const settle = (outcome: FrameOutcome): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      if (outcome.kind === 'none') {
        conversion.kill();
      }
      resolve(outcome);
    };
    const none = (reason: NoFrameReason): FrameOutcome => ({
      kind: 'none',
      reason,
    });
    const onAbort = (): void => settle(none('aborted'));
    const timer = setTimeout(() => settle(none('timed-out')), FRAME_BUDGET_MS);

    signal.addEventListener('abort', onAbort);
    conversion.stdout.on('data', (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    conversion.stdout.on('error', () => settle(none('failed')));
    conversion.stdout.on('close', () => settle(none('failed')));
    conversion.stdout.on('end', () => {
      const bytes = Buffer.concat(chunks);
      settle(
        bytes.length > 0
          ? { kind: 'frame', picture: Readable.from([bytes]) }
          : none('failed')
      );
    });
  });
}

/**
 * A cut's stdout collected whole, answered only once the process has exited:
 * a `clip` on `0` with bytes, else `failed`. The budget, the signal and a
 * broken stdout kill the process, and the first of them is the reason; the
 * stdout that closes with the kill is not one.
 */
function collectClip(
  cut: PlaybackProcess,
  signal: AbortSignal
): Promise<ClipOutcome> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let stopped: NoClipReason | null = null;

    const stop = (reason: NoClipReason): void => {
      if (stopped === null) {
        stopped = reason;
        cut.kill();
      }
    };
    const onAbort = (): void => stop('aborted');
    const timer = setTimeout(() => stop('timed-out'), CLIP_BUDGET_MS);
    const ended = new Promise<void>((done) => {
      cut.stdout.on('end', done);
      cut.stdout.on('close', done);
    });

    signal.addEventListener('abort', onAbort);
    cut.stdout.on('data', (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    cut.stdout.on('error', () => stop('failed'));
    void Promise.all([cut.exited, ended]).then(([code]) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      const bytes = Buffer.concat(chunks);
      resolve(
        stopped === null && code === 0 && bytes.length > 0
          ? { kind: 'clip', clip: Readable.from([bytes]) }
          : { kind: 'none', reason: stopped ?? 'failed' }
      );
    });
  });
}

/**
 * What the format policy is allowed to know about this machine: whether there
 * is a component at all, and what it can encode with. A component that is not
 * there is not an error here either — it is a machine that can only direct-play,
 * which is a reduced app rather than a broken one.
 */
function availabilityOf(
  component: PlaybackComponent | null
): ComponentAvailability {
  return {
    available: component !== null,
    hardwareEncoder: component?.hardwareEncoder ?? null,
  };
}

/**
 * Compose the playback domain over a managed media directory and the
 * **Component slot** this machine resolves its **Playback component** through.
 *
 * The directory is bound here rather than passed per call, so every route
 * reaches the same tree and none of them can be handed a different root by a
 * request. `main.ts` composes it from `FAMILYFLIX_MEDIA_PATH` and the slot over
 * `FAMILYFLIX_COMPONENT_PATH`; the tests compose it from a temporary directory
 * and `fixedSlot` over a fake that never spawns anything.
 *
 * `libraryFolderPath` reads a **Library folder**'s path by its id, which is
 * where a Linked video is resolved; `main.ts` composes it over `storage`.
 *
 * **The slot rather than a component**, and read inside every method rather
 * than closed over here: that is the whole of what makes a component installed
 * from Settings while the app runs honoured by the next press of Play, with
 * nothing to invalidate and no restart. A domain that closed over one would
 * answer the startup machine for the rest of the evening.
 *
 * A slot answering `null` is a machine with no FFmpeg on it — CI is that
 * machine, and so is a family whose installer has not run yet.
 */
export function createPlayback(
  mediaPath: string,
  slot: ComponentSlot,
  libraryFolderPath: LibraryFolderPath
): Playback {
  /**
   * The domain's one call of the format policy: a file, the component and the
   * probe already read off it → the **Playback path** at that offset for that
   * **Audio track index**. `decide` asks it once per request, and `read` once
   * more per track over the same probe.
   */
  const decisionFor = (
    file: string,
    component: PlaybackComponent | null,
    probe: MediaProbe | null,
    offsetSeconds: number,
    audioTrack: number
  ): PlaybackDecision =>
    choosePlaybackPath({
      file,
      probe,
      component: availabilityOf(component),
      offsetSeconds,
      audioTrack,
    });

  /**
   * Read the slot, probe once and decide, which is the one thing both `read`
   * and `stream` do. Neither remembers the answer: the decision is made per
   * request from the file and from whatever the slot holds now, which is what
   * lets a film that could not be played this morning play this afternoon.
   */
  const decide = (file: string, offsetSeconds = 0, audioTrack = 0) => {
    const component = slot.current();
    const probe = component === null ? null : component.probe(file);
    return {
      component,
      probe,
      decision: decisionFor(file, component, probe, offsetSeconds, audioTrack),
    };
  };

  /**
   * How long the film runs: the probe's answer when there was a probe, and the
   * container's own header when there was not — which is the machine with no
   * component on it, reading the one format it can parse unaided.
   */
  const lengthOf = (file: string, probe: MediaProbe | null): number =>
    probe?.durationSeconds ?? mediaDuration(file) ?? 0;

  /**
   * How long the film in a file runs and its rung, or `null`s: `component`'s
   * probe, guarded around the probe alone so a component that died mid-answer
   * still leaves the header to be read, then the container's own `moov`/`mvhd`
   * for the duration. The quality has no header to fall back on.
   */
  const measureOf = (
    file: string,
    component: PlaybackComponent | null
  ): VideoMeasure => {
    let probed: MediaProbe | null = null;
    try {
      probed = component?.probe(file) ?? null;
    } catch {
      probed = null;
    }

    const quality = qualityOf(probed?.frameSize ?? null);
    const seconds = probed?.durationSeconds ?? null;
    if (seconds !== null && seconds > 0) {
      return { durationSeconds: seconds, quality };
    }

    // `mediaDuration` already answers `null` for a file that will not say,
    // which is every container but this one and this one truncated.
    return { durationSeconds: mediaDuration(file), quality };
  };

  /**
   * A row's video → its file: under the media root, or a **Linked video**
   * under its Library folder, whose reach is read afresh on every call. Read
   * by its member and by `openVideo`.
   */
  const videoFile: Playback['videoFile'] = ({ videoPath, videoFolderId }) => {
    let file: string | null;
    if (videoFolderId === null) {
      file = mediaFilePath(mediaPath, videoPath);
    } else {
      const folder = libraryFolderPath(videoFolderId);
      if (folder !== null && readableFolderSync(folder) !== 'readable') {
        return { kind: 'unreachable' };
      }
      file = folder === null ? null : linkedVideoPath(folder, videoPath);
    }
    return file === null ? { kind: 'missing' } : { kind: 'file', file };
  };

  /**
   * How `frame` and `clip` both begin: the slot read once, so the probe and
   * the spawn are the same component, the video resolved, its length measured
   * and the signal asked, the first that fails being the reason.
   */
  const openVideo = (video: StoredVideo, signal: AbortSignal): OpenedVideo => {
    const component = slot.current();
    if (component === null) {
      return { kind: 'none', reason: 'no-component' };
    }
    const found = videoFile(video);
    if (found.kind !== 'file') {
      return { kind: 'none', reason: found.kind };
    }
    const { durationSeconds } = measureOf(found.file, component);
    if (durationSeconds === null || durationSeconds <= 0) {
      return { kind: 'none', reason: 'no-duration' };
    }
    if (signal.aborted) {
      return { kind: 'none', reason: 'aborted' };
    }
    return { kind: 'opened', component, file: found.file, durationSeconds };
  };

  return {
    videoFile,
    read: (file) => {
      const { component, probe, decision } = decide(file);
      const durationSeconds = lengthOf(file, probe);

      // A film whose length nothing can determine is a film that cannot be
      // played, not a film that plays with a scrubber drawn to nowhere: the
      // duration is what a seek clamps against and what the finish threshold is
      // a percentage of, so a player handed nought has nothing to work from.
      if (
        decision.path === 'cannot-play' ||
        decision.path === 'no-track' ||
        durationSeconds <= 0
      ) {
        return { path: 'cannot-play', durationSeconds: 0, audioTracks: [] };
      }

      // Each track's own path, from the one probe: what choosing it would take.
      const tracks = audioTracks(
        probe,
        (audioTrack) => decisionFor(file, component, probe, 0, audioTrack).path
      );
      return { path: decision.path, durationSeconds, audioTracks: tracks };
    },
    measure: (file) => measureOf(file, slot.current()),
    stream: (file, offsetSeconds = 0, audioTrack = 0) => {
      const { component, probe, decision } = decide(
        file,
        offsetSeconds,
        audioTrack
      );

      if (decision.path === 'no-track') {
        return { path: 'no-track' };
      }
      if (decision.path === 'direct') {
        return { path: 'direct' };
      }
      // `component === null` is already what made the decision `cannot-play`;
      // it is repeated because a conversion cannot be spawned by nothing, and
      // stating it here is cheaper than a caller having to know that.
      if (decision.path === 'cannot-play' || component === null) {
        return { path: 'cannot-play' };
      }
      // Checked here rather than at the route, because this is where the film's
      // length is known — and checked before the spawn, which is the whole
      // point: the process that would be started over an unreachable second
      // never produces a byte and never ends.
      if (offsetSeconds > lengthOf(file, probe)) {
        return { path: 'past-end' };
      }

      return { path: 'converted', conversion: component.spawn(decision.args) };
    },
    subtitleFile: (storedPath) => mediaFilePath(mediaPath, storedPath),
    cues: (file) => {
      try {
        return parseSubtitle(file, readFileSync(file, 'utf8'));
      } catch {
        // A file that vanished between the containment check and the read, or
        // one this process cannot open. Same silence: the film plays on.
        return [];
      }
    },
    capabilities: () => ({
      component: slot.info(),
      codecs: capabilities(slot.current()),
    }),
    receiveComponent: () => slot.receive(),
    removeComponent: () => slot.remove(),
    frame: async (video, signal) => {
      try {
        const opened = openVideo(video, signal);
        if (opened.kind === 'none') {
          return opened;
        }
        const { component, file, durationSeconds } = opened;

        const conversion = component.spawn(
          frameArgs(file, durationSeconds * FRAME_POINT)
        );
        return await collectFrame(conversion, signal);
      } catch {
        return { kind: 'none', reason: 'failed' };
      }
    },
    clip: async (video, signal) => {
      try {
        const opened = openVideo(video, signal);
        if (opened.kind === 'none') {
          return opened;
        }
        const { component, file, durationSeconds } = opened;
        const atSeconds = durationSeconds * FRAME_POINT;
        if (durationSeconds - atSeconds < CLIP_SECONDS + CLIP_FADE_SECONDS) {
          return { kind: 'none', reason: 'too-short' };
        }

        const cut = component.spawn(clipArgs(file, atSeconds), {
          background: true,
        });
        return await collectClip(cut, signal);
      } catch {
        return { kind: 'none', reason: 'failed' };
      }
    },
    fitArt: async (picture, width, format) => {
      try {
        const component = slot.current();
        if (component === null) {
          return { kind: 'none', reason: 'no-component' };
        }
        return await collectFit(
          component.spawn(fitArgs(width, format), { input: picture })
        );
      } catch {
        return { kind: 'none', reason: 'failed' };
      }
    },
  };
}
