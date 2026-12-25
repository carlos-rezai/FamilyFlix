# 92: Moving backdrop

> **Initiative:** `moving-backdrop`
> **PRD:** not yet written; step 74 of the build order
> **Handoff:** none; phase 1 amends `page.MoviePage.dc.html`,
> `page.SeriesPage.dc.html`, `page.SettingsPage.dc.html`, `FamilyFlix.dc.html`
> and `COMPONENT-SPEC.md` first

This log is the `grill-me` session for **Moving backdrop** (step 74), held
against the code as it stood on 2026-12-25 (`e0797f92`). It is an immutable
snapshot of that moment. The session ran alone, and the maintainer approved
every recommendation in advance, asking that the codebase stay consistent with
its naming, code conventions, patterns and architecture. Its input was step 74's
checklist entry: _a Settings switch, off by default, that plays a short, silent,
looping clip behind a movie's or series' detail page in place of the still
backdrop. FamilyFlix cuts the clip once, in the background, from the title's own
video file and keeps it in its own media folder. The still shows first, and stays
wherever there is no clip._

## Background

What exists, read off the code:

- **One molecule draws the art.** `DetailBackdrop` is the `Artwork` under the
  **Backdrop veil**, on four pages: Movie, Series, Season and Playlist.
  `COMPONENT-SPEC.md` says of it _No motion, no blur_ (logs 34 and 72).
- **FFmpeg already reads a title's own video for a picture.** `Playback.frame`
  takes a **Frame still** at the **Frame point**, a third of the way in, with
  input seeking, a budget and an `AbortSignal`, and answers a value, never a
  throw. `frameArgs` is its argv.
- **Background passes have a shape.** The **Quality sweep** and the **Art
  sweep** run on every start, one row at a time, never throw, and are stopped by
  the **Ordered shutdown**. A row that gave nothing is asked again on the next
  start.
- **A title may have no Media folder**: a **Linked video** with no art has none.
  `lateReserve` (in `enrichment/`) opens or reserves one on the first write.
- **`storage.onChange`** tells `main.ts` of every write to a title that lies in a
  **Library folder**; a title in none tells no one.
- **`/api/images`** serves the whole **Managed media directory**, ranges
  included.
- **Holding `ffmpeg.exe` open refuses a component upload** on Windows (the
  **In-use refusal**), which tells the maintainer to stop the film.

Measured in this session, with the bundled FFmpeg and the argv of Q9:

| Source                                    | Cut   | Clip   |
| ----------------------------------------- | ----- | ------ |
| Solo, H.264 1728x720                      | 1.5 s | 0.5 MB |
| Rogue One, H.264 1728x720                 | 1.7 s | 0.4 MB |
| The Force Awakens, H.264                  | 1.8 s | 1.3 MB |
| 45 s of Solo re-encoded to 10-bit 4K HEVC | 2.2 s | 0.3 MB |

The first clip, piped out as a fragmented MP4 and served by `express.static`,
was looped for 23 s in the repo's own Electron: it reports its duration, seeks,
and its longest gap between two frames, two loop points included, was 54 ms,
where a frame is 42.

## Problem

1. Every detail page is a still picture, and a title with no **Backdrop** is a
   gradient, though its video is right there.
2. The clip must cost a parent nothing: no wait, no stutter in a film, no
   internet, nothing written beside the originals.

## Questions and Answers

### Scope

1. **Which pages?** ✅ **The Movie page and the Series page.** ❌ The Season
   page and the Playlist page: lists to read, where motion behind the rows gets
   in the way, and a playlist's art is only its first title's.

2. **What turns it on?** ✅ **A Setting, _Moving backdrop_, off by default**, one
   for both kinds, kept as its siblings are: `moving-backdrop`,
   `DEFAULT_MOVING_BACKDROP`, `POST /api/settings/moving-backdrop`,
   `saveMovingBackdrop`, held by `DisplayPreferenceProvider`.

3. **What are the things called?** ✅ **Moving backdrop** is the Setting and what
   the page does; **Backdrop clip** is the file; the **Clip sweep** makes them;
   the **Clip source** is the video one is cut from. ❌ "Trailer", "preview":
   those are a studio's, made to sell the film.

### The clip

4. **Cut from which video?** ✅ **A movie's own; a series' first episode**: the
   lowest season from 1 up, its lowest number, and a special only when the show
   has nothing else. If that file is missing the show has no clip: ❌ walking on
   to the next episode, whose clip would be cut again when the first came back.

5. **From where in it?** ✅ **The Frame point**, a third of the way in: past the
   titles, short of the credits, and one rule for both. ❌ Choosing a good scene:
   that is guessing at content.

6. **How long?** ✅ **10 seconds**, out of 11 read. A video without 11 seconds
   after its Frame point (under about 16.5 s in all) has no clip.

7. **How does it loop?** ✅ **Its last second fades into its first**, inside the
   file (`xfade`), so the loop point is not a cut. ❌ Two `<video>` elements
   crossfading in the page: a second decoder and a timer for what the file can
   hold. ❌ A hard cut every 10 seconds behind text.

8. **How big?** ✅ **1280 wide at most, never enlarged, 24 frames a second,
   H.264 CRF 26**: 0.4 to 1.3 MB. The veil covers 65% of it at the top and all of
   it at the bottom, so 1920 wide would double the bytes for nothing seen. No
   audio track at all: silent by its making, not by a flag.

9. **Which encoder?** ✅ **Always `libx264`, two threads, at below-normal
   priority**, so a film being played or converted goes first. ❌ The hardware
   encoder: the film's **Transcode** may be using it, and two seconds need no
   help. `PlaybackComponent.spawn`'s second argument becomes an options object,
   `{ input, background }`.

10. **A cut that fails?** ✅ **A value, `Playback.clip`'s, on `frame`'s rule**:
    no component, missing, unreachable, no duration, too short, aborted, failed,
    or past the **Clip budget** of 60 s. Unlike `frame` it is a clip only when the
    process exits `0`, as a fit is: half an MP4 still has bytes. An **Uploaded
    component** without `xfade` or `libx264` gives no clips, and the still stays.

### Where it is kept

11. **Which file?** ✅ **`backdrop.clip.mp4` in the title's own Media folder**,
    through `Media.storeNamed`, which writes what is no picture byte for byte. A
    **Delete** takes it with the folder, a **Factory reset** with the root, and
    _Space used_ counts it. `lateReserve` finds the folder, and moves from
    `enrichment/` to `media/`, now that a second domain needs it.

12. **What does the library remember?** ✅ **A table, `backdrop_clips`
    (migration 22)**: the title, the clip's **Stored path**, and the video it was
    cut from. ❌ Three columns on each of two tables. ❌ Looking for the file on
    disk: it cannot say which video it came from.

13. **When is a clip out of date?** ✅ **When its recorded video is no longer the
    title's Clip source.** The read answers `null` for it at once, so a page never
    plays another film's clip, and the sweep cuts a new one over it. A better copy
    under the same path keeps its clip: it is the same film. Accepted: a wrong
    video replaced through the form by one of the same name keeps it too.

14. **Does it travel?** ❌ **No.** An **Export**, the **Layout fill** and the
    **Library sheet** know nothing of it, and nothing is written into a Library
    folder. Another PC cuts its own from the same videos. **Clear details**
    leaves it: it is no detail, and a Sync could not bring it back.

15. **Switched off, are the clips deleted?** ❌ **No.** The page draws its still,
    the sweep stops, and the files stay, so switching back on is instant.

### When it is cut

16. **For every title, or when its page is opened?** ✅ **Every title, in the
    background: the Clip sweep.** A page is mostly opened once, just before
    playing, and a clip cut on opening would be ready for a visit that never
    comes. 1,000 titles are about 1 GB and, at the measured pace, under an hour.

17. **In what order?** ✅ **The Quality sweep's**: movies A to Z, then series, one
    at a time, yielding between two.

18. **What starts it?** ✅ **The server's start, the switch going on, and every
    Library change** (`storage.onChange`), each through one idempotent `start()`.
    It does nothing while the switch is off or a run is going, but a run asked
    again lists again before it ends, so a title added meanwhile is cut. A title
    in no Library folder waits for the next change or the next start.

19. **A title that gave none?** ✅ **Asked again on the next start of FamilyFlix,
    as the other sweeps do**, never twice in one sitting: otherwise every heart
    pressed would try a broken file again.

20. **What stops it?** ✅ **`stop()`: the cut in hand is killed, nothing is
    recorded, and it resolves once the process is gone.** A later `start()` runs
    again. Called by:
    - the switch going off;
    - a component upload before it installs, and a component remove, each starting
      it again after. Without this the In-use refusal would name a film nobody is
      playing;
    - a **Factory reset**, before it erases, started again only if the erase is
      refused. The switch is a Setting, so a reset library has it off;
    - the **Ordered shutdown**, once the listener has closed, when no request can
      start it again.

21. **A title deleted, or its video replaced, during its cut?** ✅ **Its source is
    read again before the write**, the **Frame fill**'s rule; if it changed the
    clip is dropped, and no Media folder is reserved.

22. **Is progress shown?** ❌ **No.** Neither other sweep shows any, nobody waits
    for this, and the row's line says it happens little by little.

### On the page

23. **How does the page learn of it?** ✅ **`backdropClipPath` on the two detail
    reads**, optional and absent elsewhere, as `deleteFacts` is. `detailView` and
    `seriesView` make it a url with `imageUrl`. No route is added, and a clip that
    lands while its page is open is there on the next visit.

24. **Which side honours the switch?** ✅ **The client**, as _Show video quality_:
    `useBackdropClip` answers `null` while the preference is off or unread, so a
    switch flipped needs no read made again.

25. **When does it start?** ✅ **1.5 seconds after the page has drawn**: the page
    opens on its still as it always has, and a page only passed through never asks
    for the clip. Then it fades in over the still with `--dur-slow`, once it is
    `playing`. The still stays under it, so there is never a gap.

26. **A title with no Backdrop?** ✅ **The clip plays over its Gradient
    fallback**: it is the title that gains most.

27. **Under reduced motion?** ✅ **No clip**, whatever the switch says.
    `prefersReducedMotion` leaves `WelcomeProvider` for `src/utils/`, now that a
    second unit asks. ❌ Saying so in the Settings row: one more line for every
    family about a thing few have on.

28. **A clip that will not play?** ✅ **The still, and nothing said**: it is never
    drawn before `playing`, so an error leaves the page as it was.

29. **Who draws it?** ✅ **`DetailBackdrop`**, with one new optional prop,
    `clipUrl`: a plain `<video muted loop autoPlay playsInline>` between the
    `Artwork` and the veil, `object-fit: cover`, inside the same `aria-hidden`
    root. The Season and Playlist pages pass none. The veil is unchanged, so the
    text is as readable over a bright scene as over a bright still.

30. **What does the Settings row say?** ✅ In the Display group, after _Half-star
    rating filter_, its whole row not drawn until the read lands and with no
    snackbar:

    > **Moving backdrop**
    > Play a short, silent clip from the movie or show behind its page.
    > FamilyFlix makes the clips little by little in the background and keeps
    > them in its media folder, about 1 MB each. Off, the page shows its picture.

### Proof and documents

31. **What proves it?** ✅
    - `clipArgs.test.ts`: the seek before the input, no audio, the fade, never
      enlarged.
    - `createPlayback.clip.test.ts`: every `none`, a non-zero exit, the kill, and
      `background` on the spawn.
    - `backdropClips.test.ts`: the Clip source per kind, specials last, an
      out-of-date clip answered `null` and listed again.
    - `createClipSweep.test.ts`: off does nothing; the order; `stop` then `start`;
      a title added during a run; a failure asked once; a title deleted mid-cut.
    - `db.backdropClips.test.ts`, and the `ERASED_TABLES` guard.
    - `routes.movingBackdrop.test.ts`: the Setting, the two reads, the sweep
      stopped around a component swap and a reset.
    - `orderedShutdown.test.ts`: stopped after the listener.
    - `useBackdropClip.test.tsx`: off, unread, reduced motion, the 1.5 s.
    - `DetailBackdrop.test.tsx`: hidden until `playing`, hidden on an error, no
      `<video>` with no url.
    - `DisplaySection.test.tsx`: the row.
    - `e2e/specs/movingBackdrop.spec.ts`: a playable Die Hard; the switch on; its
      page opens on the still and then its clip is playing; off, the still again.

32. **Which documents change?** ✅ This log, the checklist (step 74, 🚧) and the
    glossary now. Phase 1: the prototype files and `COMPONENT-SPEC.md`, whose _No
    motion, no blur_ becomes _no motion but the Backdrop clip's; no blur_.
    CLAUDE.md and the README are untouched. Ticked ✅ only after the refactor.

## Design

### Types

```ts
// server/src/playback/clipArgs/clipArgs.ts
export const CLIP_SECONDS = 10;
export const CLIP_FADE_SECONDS = 1;
/** One **Backdrop clip**'s argv, beside `frameArgs`: a fragmented MP4 to stdout. */
export function clipArgs(file: string, atSeconds: number): string[];

// server/src/playback/ffmpegComponent/ffmpegComponent.ts
export interface SpawnOptions {
  /** Handed in as its stdin: the picture a fit reads off `pipe:0`. */
  input?: Buffer;
  /** Run below normal priority, behind a film being played. */
  background?: boolean;
}
spawn(args: string[], options?: SpawnOptions): PlaybackProcess;

// server/src/playback/createPlayback/createPlayback.ts
export type NoClipReason = NoFrameReason | 'too-short';
export type ClipOutcome =
  | { kind: 'clip'; clip: Readable }
  | { kind: 'none'; reason: NoClipReason };
// Playback gains; `aborted` is answered once the process has exited
clip(video: StoredVideo, signal: AbortSignal): Promise<ClipOutcome>;

// server/src/library/backdropClips/backdropClips.ts
/** A title and its **Clip source**, with no **Backdrop clip** of it yet. */
export interface UnclippedTitle extends StoredVideo {
  kind: 'movie' | 'series';
  id: string;
  title: string;
  year: number | null;
}
export interface BackdropClipsRepository {
  unclippedTitles(): UnclippedTitle[];
  /** `null` for no title, or a show with no episode. */
  clipSourceOf(kind: 'movie' | 'series', id: string): StoredVideo | null;
  /** The clip's Stored path; `null` for none, or one of another video. */
  backdropClipOf(kind: 'movie' | 'series', id: string): string | null;
  /** Tells no `onChange` listener: no sheet cell changes. */
  recordBackdropClip(
    kind: 'movie' | 'series',
    id: string,
    source: StoredVideo,
    path: string
  ): void;
}

// server/src/playback/createClipSweep/createClipSweep.ts
export interface ClipSweep {
  /** Cut what has no clip, if the switch is on. Resolves when the run ends. */
  start(): Promise<void>;
  /** Kill the cut in hand; resolves once its process is gone. */
  stop(): Promise<void>;
}

// src/types: Movie and SeriesDetail gain, on the detail reads alone
backdropClipPath?: string | null;

// src/hooks/useBackdropClip/useBackdropClip.ts
/** The clip to draw now, or `null`: off, unread, reduced motion, too early. */
export function useBackdropClip(clipUrl: string | null): string | null;

// DetailBackdropProps gains
clipUrl?: string | null;
```

```sql
-- migration 22
CREATE TABLE backdrop_clips (
  movie_id TEXT UNIQUE REFERENCES movies(id) ON DELETE CASCADE,
  series_id TEXT UNIQUE REFERENCES series(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  video_path TEXT NOT NULL,
  video_folder_id TEXT, -- no foreign key: only ever compared
  CHECK ((movie_id IS NULL) <> (series_id IS NULL))
);
```

The argv, as measured, with `-ss` at the Frame point:

```
-ss <at> -t 11 -i <file> -an -sn -filter_complex
  [0:V:0]fps=24,scale='min(1280,iw)':-2,format=yuv420p,setsar=1,split[a][b];
  [a]trim=start=1,setpts=PTS-STARTPTS[body];
  [b]trim=end=1,setpts=PTS-STARTPTS[head];
  [body][head]xfade=transition=fade:duration=1:offset=9[v]
-map [v] -c:v libx264 -preset veryfast -crf 26 -threads 2
-movflags frag_keyframe+empty_moov+default_base_moof -f mp4 pipe:1
```

The measured runs used `scale=1280:-2`; the `min` is new here, for a small video.

### The units

| Unit                           | Where                                          | Change                                     |
| ------------------------------ | ---------------------------------------------- | ------------------------------------------ |
| `clipArgs` (new)               | `server/src/playback/clipArgs/`                | the argv                                   |
| `ffmpegComponent`              | `server/src/playback/ffmpegComponent/`         | `SpawnOptions`                             |
| `createPlayback`               | `server/src/playback/createPlayback/`          | `clip`                                     |
| `createClipSweep` (new)        | `server/src/playback/createClipSweep/`         | the **Clip sweep**                         |
| `lateReserve`                  | `server/src/enrichment/` → `server/src/media/` | moved, unchanged                           |
| `backdropClips` (new)          | `server/src/library/backdropClips/`            | the table's one reader and writer          |
| `migrations`, `resetDatabase`  | `server/src/db/`                               | migration 22; one more erased table        |
| `settings`                     | `server/src/library/settings/`                 | `movingBackdrop`                           |
| `createApiRouter`              | `server/src/routes/`                           | the Setting, the two reads, stop and start |
| `orderedShutdown`, `main.ts`   | `server/src/`                                  | composed, started, stopped                 |
| `saveMovingBackdrop` (new)     | `src/App/saveMovingBackdrop/`                  | the wire call                              |
| `useMovingBackdrop` (new)      | `src/App/useMovingBackdrop/`                   | `useQualityTags`' twin                     |
| `DisplayPreferenceProvider`    | `src/App/`                                     | one more held value                        |
| `prefersReducedMotion`         | `WelcomeProvider` → `src/utils/`               | moved, with its media query                |
| `useBackdropClip` (new)        | `src/hooks/useBackdropClip/`                   | what to draw, and when                     |
| `DetailBackdrop`               | `src/components/DetailBackdrop/`               | `clipUrl`                                  |
| `detailView`, `seriesView`     | `src/features/`                                | `backdropClipUrl`                          |
| `MovieDetail`, `SeriesDetail`  | `src/features/`                                | pass the clip                              |
| `DisplaySection`               | `src/features/settings/DisplaySection/`        | the row                                    |
| `movingBackdrop.spec.ts` (new) | `e2e/specs/`                                   | the walk of Q31                            |

```mermaid
flowchart LR
  A["server start, switch on, Library change"] --> S{"switch on?"}
  S -->|no| X["nothing"]
  S -->|yes| L["unclippedTitles: movies, then series"]
  L --> C["Playback.clip at the Frame point"]
  C -->|none| N["next title; asked again next start"]
  C -->|clip| R{"source still the same?"}
  R -->|no| N
  R -->|yes| W["backdrop.clip.mp4 in its Media folder, then its row"]
  W --> N
  W -.->|"the next detail read"| P["the still, 1.5 s, then the clip fades in"]
```

### Chosen and rejected

- ✅ One file cut ahead; ❌ streaming ten seconds of the film itself: an MKV
  would start a conversion for every page opened.
- ✅ An MP4 the app can already play; ❌ an animated WebP or a GIF: many times
  the bytes.
- ✅ Every title, in the background; ❌ on the first visit.
- ✅ A table naming the video; ❌ a file nobody can date.
- ✅ The fade inside the file; ❌ in the page.
- ✅ The switch read by the client; ❌ by the detail routes.
- ✅ `libx264` behind the film; ❌ the hardware encoder.

## Implementation Plan

1. **Prototype.** The clip layer on the two pages, the Settings row, its state in
   `FamilyFlix.dc.html`; `COMPONENT-SPEC.md`.
2. **One movie, end to end.** `clipArgs`, `SpawnOptions`, `Playback.clip`,
   migration 22, `backdropClips`, the Setting and its row, the sweep on start and
   on the switch, `backdropClipPath`, `useBackdropClip`, `DetailBackdrop`. Demo:
   switch on, open Solo, its clip fades in.
3. **Series.** The first episode as the Clip source, the Series page.
4. **The edges.** Library changes, a replaced video, a title deleted mid-cut, the
   component swap, the reset, the shutdown.
5. **The walk.** `movingBackdrop.spec.ts`, a film played while the sweep runs, a
   real library timed, the docs per Q32.

## Trade-offs

- **Easier:** a title with no Backdrop gets a living page, offline, with nothing
  to choose. A second use of a clip would find one ready.
- **Harder:** a third background pass, the first that costs real work, so it is
  the first with a `stop` that others call.
- **Accepted:** a clip may land on a dull, dark or frightening moment, since
  nothing looks at the picture; HDR films look a little pale, as their
  **Transcode** does; black bars inside a video show as bars; a drive plugged in
  after FamilyFlix opened may wait for the next start.
- **Not measured:** the pace at below-normal priority, over USB, or on the
  parents' PC. Phase 5 does.
- **Out of scope:** sound, choosing or redoing a clip by hand, deleting them all,
  clips on cards or the Season page, clips in an Export.
