> **Initiative:** `episode-skip`
> **Issue:** #805 (the PRD, step 68)
> **Design log:** `docs/design-logs/86-episode-skip.md`
> **Handoff:** none; phase 1 amends `feat.PlayerControls.dc.html`, `FamilyFlix.dc.html` and `COMPONENT-SPEC.md` first
> **Build order:** step 68, **Episode skip**. No migration, no new route, no new Setting, no new dependency.

## Problem Statement

While an **Episode** plays, the only way to another one is out: Back, the Season page, an Episode row. That is three presses, and it leaves fullscreen. The **Up next card** offers the following episode, but only in the last 15 seconds, and after its _Cancel_ nothing in the player reaches that episode at all. There is no way to the episode before, not even at the end.

My parents meet this when they open the wrong episode, when they have already seen the one that opens, and when an episode's file won't play.

## Solution

**Episode skip**: two buttons in the player's transport row, _Previous episode_ and _Next episode_, right after _Forward 10s_, and two keys, `p` and `n`.

- They walk the show in series order (season, then number, across seasons, watched or not), one the exact inverse of the other.
- Each press is a **Sideways move**: fullscreen, the volume, the **Audio choice** and the **Subtitle choice** carry over, and Back is still one step to where the evening began.
- The episode opens as any open does, at its resume position. The one left keeps its place, or is **Watched** past the **Finish threshold**. The press itself marks nothing.
- At the show's first and last episode the button with nowhere to go is disabled, not absent, so nothing moves under the pointer.
- A **Movie**'s player looks and works as today.

## User Stories

### Changing episode

1. As a parent, I want a _Next episode_ button while an episode plays, so that I can move on without leaving the player.
2. As a parent, I want a _Previous episode_ button, so that I can go back to the one before.
3. As a parent, I want the buttons to work at any moment of the episode, so that I needn't wait for its last 15 seconds.
4. As a parent, I want fullscreen to stay as it was after a press, so that the picture doesn't shrink between episodes.
5. As a parent, I want the volume, the audio language and the subtitles to carry over, so that I set them once an evening.
6. As a parent, I want the new episode to start playing at once, also when I had paused the one before, so that one press is enough.
7. As a parent, I want the title line to name the episode now playing, so that I can see where I landed.
8. As a parent, I want to press several times in a row to find an episode, so that I can look for it from the sofa.
9. As a parent, I want one Back to leave the player after any number of presses, so that I don't walk back through every episode I passed.
10. As a parent who opened the player with no history behind it, I want Back to land on the season of the episode now playing, so that I arrive where I am in the show.

### Which episode

11. As a parent, I want Next on a season's last episode to open the next season's first, so that a season's end doesn't stop me.
12. As a parent, I want Previous on a season's first episode to open the last one of the season before, so that the way back is the way I came.
13. As a parent, I want episode numbers missing from the library stepped over, so that a gap isn't a dead end.
14. As a parent, I want watched episodes included, so that Next is always simply the next one.
15. As a parent, I want Previous to undo Next and Next to undo Previous, so that a wrong press costs one more press.
16. As a parent, I want Previous on S01E01 of a show with specials to open its last special, so that the order is the one the Series page draws.
17. As a parent, I want the buttons never to leave the show, so that I don't land in another series.

### Keeping my place

18. As a parent, I want the episode I leave to keep its position, so that coming back to it resumes there.
19. As a parent, I want an episode I pressed Next on halfway not marked watched, so that a wrong press doesn't lose it.
20. As a parent, I want an episode I leave in its credits marked watched, however I leave it, so that it doesn't sit in **Continue Watching**.
21. As a parent, I want that to hold when I paused in the credits first, so that a pause doesn't decide whether I have seen it.
22. As a parent, I want episodes I only passed through to leave **Continue Watching** as it was, so that looking for one doesn't reorder my shelf.

### Up next

23. As a parent, I want _Next episode_ to work after I pressed _Cancel_ on the Up next card, so that cancelling the auto-play isn't giving up the next episode.
24. As a parent, I want the Up next card, its countdown, _Play now_ and _Cancel_ to work as today, so that nothing I know changes.

### At the ends, while loading, when a file is missing

25. As a parent, I want _Previous episode_ dimmed on the show's first episode, so that I see there is nothing before it.
26. As a parent, I want _Next episode_ dimmed on the show's last, for the same reason.
27. As a parent, I want both buttons always in the same place, so that a second press never hits the other one.
28. As a parent, I want the buttons drawn from the first frame and dimmed until the episode has loaded, so that the row doesn't jump.
29. As a parent, I want both buttons usable from the notice of an episode whose file is missing, can't be reached or can't be played, so that I can move past it without leaving.
30. As the maintainer, I want an episode whose file is missing still opened by the buttons, so that we learn it is gone rather than have it silently passed over.
31. As a parent, I want Back to work when the episode's read fails, so that I am never stuck there.

### Keys and accessibility

32. As a parent with a keyboard, I want `n` and `p` for next and previous, so that I needn't find the pointer.
33. As a parent, I want a held `n` to move one episode, so that leaning on the keyboard doesn't run through a season.
34. As a parent, I want `n` and `p` to do nothing where the button is dimmed or not drawn, so that key and button agree.
35. As a parent, I want `n` and `p` left alone while I type or have the audio or subtitle menu open, so that they obey the rules of the other keys.
36. As a screen-reader user, I want the buttons named _Previous episode_ and _Next episode_ and announced as unavailable at the ends, so that I know what they do.
37. As a parent, I want each button's name as its tooltip, so that the icons explain themselves.

### Movies

38. As a parent watching a movie, I want no episode buttons and no reaction to `n` and `p`, so that the player offers only what applies.

## Implementation Decisions

### Types and the wire

- **`EpisodeRef`** replaces `NextEpisodeRef`, fields unchanged (`id`, `season`, `number`, `title`, `stillPath`): it now names either **Neighbour episode**.
- **`EpisodeRead` gains `previous: EpisodeRef | null`** beside `next`. `GET /api/episodes/:id` answers it; the route itself doesn't change.
- **The series reader** gains the prepared statement `selectPreviousEpisode`, the mirror of `selectNextEpisode`: same series, a lower season or the same season and a lower number, ordered descending, the first row. One helper maps both rows to an `EpisodeRef`. A series holds each season and number once (a unique constraint), so the two are exact inverses.

### Primitives

- **`PreviousIcon` and `NextIcon`**: a solid triangle against a bar, on `IconBase` with `fill="currentColor"` as `PlayIcon`. Named without "episode", since a primitive knows no domain. `SkipBackIcon` and `SkipForwardIcon` stay the ±10s buttons'.

### The player

- **`useEpisodeSkip({ episode, navigate })`** (new hook, the deep module here) answers `{ previousEpisode, nextEpisode }`, each a handler or `null`: `null` for a movie, before the read lands, after a failed read, and at that end of the show. A handler navigates to the neighbour's play path with a `replace`. It writes nothing and doesn't read `useUpNext`'s state, so _Cancel_ doesn't reach it.
- **`PlayerControls`** gains `hasEpisodeSkip`, `onPreviousEpisode` and `onNextEpisode`. The pair is drawn when `hasEpisodeSkip` (the **Playable**'s kind, known at the first frame), after _Forward 10s_ and before the volume, as 44px `ChromeIconButton`s with 22px icons, label and tooltip alike. A `null` handler draws its button disabled, with `IconButton`'s own disabled face.
- **`usePlayerKeys`** gains `onPreviousEpisode` (`p`) and `onNextEpisode` (`n`), either case, `null` doing nothing. These two alone ignore `event.repeat`. The guards for typing, open menus and browser shortcuts already cover them.
- **`Player`** calls the hook and hands the same two handlers to the controls and the keys.
- **`PlayerScreen`** doesn't change: its **Fullscreen surface** already outlives the player inside it.
- **`useUpNext` and `UpNextCard`** change only in the renamed type.

### The way out: a correction to the Finish threshold

Log 86 (Q10, Q11) relies on an episode left past 95% ending up watched. Read against the code, that is not always so, for Back as well: `useWatchReporter`'s exit write does nothing unless the film moved 5 seconds since the _last write_. Every tick, pause and settled seek is a write, so an episode paused in its credits, or left within 5 seconds of a tick, stays part-watched.

- **On the way out, past the Finish threshold, the film is watched if it has been watched at all in this sitting**: something was already written, or it moved 5 seconds or more since it started playing.
- Unchanged: a film opened past 95% and left at once writes nothing; a position before the threshold is written only after 5 seconds of movement; a finished film is marked once.
- The reporter is shared, so this holds for a **Movie** and for Back too. It is what the glossary's **Finish threshold** already says, and it is the only thing this step changes for a movie.

### Prototype (phase 1)

- `feat.PlayerControls.dc.html`: the pair, enabled and disabled.
- `FamilyFlix.dc.html`: `episodeBefore` beside `episodeAfter`; a press keeps the position of the episode left instead of marking it watched.
- `COMPONENT-SPEC.md`: the Icons, `PlayerControls` and Series sections; _the only player addition_ gains this one.

### Phases

1. **Prototype.**
2. **Next, end to end.** The icons, `useEpisodeSkip`, the pair in the row; Next works off the `next` already on the wire, Previous is drawn disabled.
3. **Previous.** `EpisodeRef`, `selectPreviousEpisode`, `previous` on the read.
4. **The keys.**
5. **The way out.** The reporter's correction, on its own so that it can be read and reverted alone.
6. **The walk.** The end-to-end spec and the documents.

### Documents

- The checklist's step 68 is ticked only after the refactor. The glossary was written in the grill-me. The README names no player button, so it is untouched.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what the read answers from a real in-memory database, what a hook hands back and calls, what a component draws and emits. No test asserts on SQL text or CSS.
- **The series reader** (prior art: its `getEpisodeRead` block): `previous` within a season, across seasons, over a gap, from season 1 into Season 0, `null` at the first, never another show's. The route's episode suite sees `previous` over HTTP.
- **`useEpisodeSkip`** (prior art: `useUpNext`'s suite): a `replace` each way; `null` at the ends, for a movie and before the read; no request made.
- **`PlayerControls`**: the pair in its place for an episode, absent for a movie, disabled on `null`, each press calling its own handler.
- **`usePlayerKeys`**: `n` and `p` in either case, `null` doing nothing, a repeat ignored while the arrows still repeat, neither firing in a text field or an open menu.
- **`useWatchReporter`**: paused past 95% and left is watched; left past 95% within 5 seconds of a tick is watched; opened past 95% and left at once writes nothing. Its existing suite stays green unchanged.
- **`Player`**, in a suite of its own beside the Up next one: Next after _Cancel_; Next from a missing-file notice; both disabled until the read lands; nothing drawn for a movie.
- **`PlayerScreen`**: the surface is the same element after a press.
- **Fixtures**: suites that build an `EpisodeRead` by hand gain `previous`.
- **End to end**, `episodeSkip.spec.ts` (prior art: `browseAndPlay`): Tidewater's two episodes written over with playable clips; play S01E01, Next, the title reads S01E02 and Next is disabled; Previous, S01E01 again and Previous disabled; one Back to the Season page. The clips run 30 seconds, so the spec pauses each episode once it is seen playing: that keeps the Up next auto-play from doing the button's work, and holds the **Chrome** up.

## Out of Scope

- An in-player episode list and skip-intro: `COMPONENT-SPEC.md`'s decision stands.
- The keyboard's media keys and the OS media overlay.
- A setting for auto-play.
- Stepping over episodes whose file is missing.
- Any guard against a double click: Previous undoes it, and nothing was written.
- Any other change to a movie's player than the Finish threshold's correction.

## Further Notes

- **Two ways to the next episode, on purpose.** _Play now_ marks the episode watched whatever its length; _Next episode_ leaves that to the way out. They can differ only for a file under 5 minutes, whose last 15 seconds begin before 95%.
- **Disabled here, absent elsewhere.** CC and the Audio picker are absent for a whole film. This pair changes from one press to the next, and an absent Previous on S01E01 would slide in under the pointer after the first Next.
- **Words.** In prose, the player's episodes are **Neighbour episodes**; **Next episode** stays what _Resume_ plays. A bare "skip" is the ±10s move.
