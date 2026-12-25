> **Initiative:** `moving-backdrop`
> **Issue:** #888 (the PRD, step 74)
> **Design log:** `docs/design-logs/92-moving-backdrop.md`
> **Handoff:** none; phase 1 amends `page.MoviePage.dc.html`, `page.SeriesPage.dc.html`, `page.SettingsPage.dc.html`, `FamilyFlix.dc.html` and `COMPONENT-SPEC.md` first
> **Build order:** step 74, **Moving backdrop**. Migration 22 (one table), one new Setting and its route, two detail reads gain a field, no new dependency.

## Problem Statement

Every movie's and series' page is a still picture. A title with no **Backdrop** has only a colour gradient behind it, though its own video is right there on the disk.

Making those pages move must cost my parents nothing: no wait, no stutter in a film, no internet, and nothing written beside the original files.

## Solution

A switch in Settings, _Moving backdrop_, off by default. With it on, a movie's or series' page opens on its still picture as it always has. After a moment, ten silent seconds of the title's own video fade in behind the text and loop.

FamilyFlix makes these clips by itself, one at a time in the background and behind any film being played. It keeps them in its own media folder, at about 1 MB each. Wherever there is no clip, the page stays as it is today.

## User Stories

### The switch

1. As the maintainer, I want a _Moving backdrop_ switch in Settings under Display, so that the family decides whether pages move.
2. As the maintainer, I want it off until I turn it on, so that an update changes nothing by itself.
3. As the maintainer, I want one switch for movies and series, so that there is one thing to decide.
4. As the maintainer, I want its line to say the clips are made little by little, where they are kept and how big they are, so that I'm not surprised by the wait or the space.
5. As the maintainer, I want its row drawn only once the setting has been read, so that it never shows the wrong state.
6. As the maintainer, I want the switch remembered across restarts, so that I set it once.
7. As the maintainer, I want turning it off to bring the stills back and keep the clips, so that turning it on again is instant.

### On the page

8. As a parent, I want a movie's page to play a few seconds of the film behind it, so that I get a feel for it before I press Play.
9. As a parent, I want a series' page to do the same from its first episode, so that shows and films work alike.
10. As a parent, I want the page to open on its picture as fast as before, so that the clip costs me no wait.
11. As a parent, I want the clip to fade in, so that nothing jumps as I start reading.
12. As a parent, I want it silent, so that browsing in the evening disturbs nobody.
13. As a parent, I want it to loop without a visible cut, so that my eye isn't drawn from the text.
14. As a parent, I want the text as readable over the clip as over the picture, so that the page still does its job.
15. As a parent opening a title with no picture, I want its clip over the plain gradient, so that its page isn't empty.
16. As a parent opening a title with no clip yet, I want its picture and no message, so that nothing looks broken.
17. As a parent, I want a clip that won't play to leave the picture, so that a bad file stays unseen.
18. As a parent passing quickly through a page, I want no clip loaded, so that browsing stays light.
19. As a parent whose PC asks for reduced motion, I want no clip at all, so that the page respects that.
20. As a screen reader user, I want the clip left unannounced, so that the page reads as it does today.
21. As a parent, I want season and playlist pages to stay still, so that nothing moves behind a list I'm reading.

### Making the clips

22. As the maintainer, I want clips made for the whole library by themselves, so that I have nothing to press.
23. As the maintainer, I want a title I add to get its clip without a restart, so that new films join in.
24. As a parent watching a film, I want it to play smoothly while clips are being made, so that the evening isn't spoiled.
25. As a parent browsing, I want the app to stay quick while clips are being made, so that I don't notice it.
26. As the maintainer, I want clips made without internet, so that they work on my parents' PC.
27. As the maintainer, I want the originals only read, so that the drive stays as I made it.
28. As the maintainer, I want a clip made once and kept, so that the PC doesn't repeat the work.
29. As the maintainer, I want the work picked up again after FamilyFlix is closed, so that a big library is finished over several evenings.
30. As the maintainer, I want a title that can't give a clip passed over, so that one broken file doesn't stop the rest.
31. As the maintainer, I want a title that gave none tried again another day, so that a drive that was unplugged gets its turn.
32. As the maintainer, I want a video too short for a clip to keep its picture, so that nothing loops awkwardly.

### When the library changes

33. As the maintainer replacing a wrong video, I want the old film's clip gone from the page at once, so that the page never shows another film.
34. As the maintainer, I want a new clip made from the new video, so that I don't have to ask for it.
35. As the maintainer adding a show's earlier first episode later, I want its clip made again from that one, so that every show follows one rule.
36. As the maintainer deleting a title, I want its clip deleted with it, so that nothing is left behind.
37. As the maintainer correcting a title or clearing its details, I want its clip kept, so that no work is lost.
38. As the maintainer moving the library to another drive letter, I want the clips kept, so that they aren't all made again.
39. As a parent whose drive is unplugged, I want clips already made to play, so that the pages look as they always do.
40. As the maintainer, I want the clips counted in _Space used_, so that the number is true.
41. As the maintainer exporting or Syncing, I want no clip written to the drive, so that it holds only films and details.

### Around it

42. As the maintainer uploading or removing FFmpeg in Codecs, I want a clip being made never to refuse me, so that I'm not told to stop a film nobody is playing.
43. As the maintainer who had no working FFmpeg, I want the clips to start once I add one, so that I don't have to restart.
44. As the maintainer doing a **Factory reset**, I want the clips erased and the switch off, so that the library starts clean.
45. As a parent closing FamilyFlix, I want it to close promptly while a clip is being made, so that nothing keeps running.

## Implementation Decisions

### The clip

- **Ten seconds from the Frame point**, a third of the way in, of the title's **Clip source**: a movie's own video, or a show's first episode by lowest season from 1 up, a special only when it has nothing else. If that file can't be read there is no clip; the next episode is not tried.
- **It loops inside the file**: its last second fades into its first.
- **H.264 at up to 1280 wide, never enlarged, 24 frames a second, with no audio track.** Measured at 0.3 to 1.3 MB and about two seconds a cut.
- **Always the software encoder, on two threads and below normal priority**, so a film being played or converted goes first.
- **A cut that gives nothing is a value with a reason, never a throw**, as a **Frame still**'s is. It counts as a clip only when the process exits cleanly, and is killed at the **Clip budget** of 60 seconds.

### Where it is kept

- **`backdrop.clip.mp4` in the title's own Media folder**, which is reserved on the first write if the title has none.
- **Migration 22 adds one table, `backdrop_clips`**: the movie or the series, the clip's **Stored path**, and the video it was cut from. Its rows go with their title, and a Factory reset erases the table.
- **A clip whose recorded video is no longer the Clip source is out of date.** It is never answered to a page, and the next sweep cuts over it.
- **It never travels.** An **Export**, the **Layout fill** and the **Library sheet** know nothing of it, and _Clear details_ leaves it.

### Modules

- **The Clip sweep** (new, the deep module here): `start` and `stop`, nothing else. Behind them: the switch, the order, one cut at a time, titles arriving mid-run, failures, and a title that changes under a cut.
- **The backdrop clips repository** (new): the table's one reader and writer. It lists titles with no current clip, names a title's Clip source, answers its current clip, and records one. Recording tells no **Library change** listener.
- **The playback domain** gains `clip`, beside `frame`, over a pure builder of the cut's arguments. The component's `spawn` takes an options object: the input it has today, and whether to run in the background.
- **The late reserve** moves from `enrichment/` to `media/`, unchanged, now that a second domain needs it.
- **Settings** gains `movingBackdrop`, and `DisplayPreferenceProvider` holds it with its siblings.
- **`useBackdropClip`** (new hook): the clip's url in, and out what to draw now, or `null` while the switch is off or unread, under reduced motion, or in the first 1.5 seconds.
- **`DetailBackdrop`** gains one optional prop, the clip's url. It draws a muted, looping video between the art and the **Backdrop veil**, unseen until it is playing.
- **`prefersReducedMotion`** moves out of `WelcomeProvider` to the shared utils, with its media query.

### API

- `POST /api/settings/moving-backdrop` takes and echoes `{ value: boolean }`, as its siblings do, and refuses anything else with a `400`.
- The movie and series detail reads gain an optional `backdropClipPath`; no other read carries it. The client honours the switch, so the server answers the path either way. The file is served by the existing images route.

### The sweep

- **Movies A to Z, then series**, yielding between two so that requests are served.
- **Started by** the server's start, the switch going on, and every Library change. Starting it twice is harmless; a run asked again lists again before it ends.
- **Stopped by** the switch going off, a component upload just before it installs, a component remove, a Factory reset, and the **Ordered shutdown** once the listener has closed. Stopping kills the cut in hand and resolves once its process is gone. The component swap starts it again whatever its outcome; a reset does so only if the erase was refused.
- **No progress is shown.** The Settings row says the clips come little by little.

### Settled here

Cases the log doesn't rule on, or rules on in a way the code makes awkward:

- **`stop` also forgets which titles gave nothing.** The log asks a failed title again only on the next start of FamilyFlix. Taken alone, a library swept with no working FFmpeg would get no clips after one is uploaded, until a restart. Every component swap stops the sweep first, so forgetting there covers it, and hearts pressed all evening still never retry a broken file.
- **A failure is remembered with its video**, so a title whose video is replaced is tried again in the same sitting.
- **A start asked while a stop is under way waits for it.** The new run gives way once before its first cut, so the install, remove or erase that asked for the stop always goes first.
- **In a Factory reset the stop comes last before the erase**, after the pending fills and sheets are written.
- **Once the shutdown has begun, no change starts a run.** A **Frame fill** or the last write of a cancelled Sync can still land after the listener has closed, and would otherwise start a cut with the database closing.
- **A stop that arrives once the cut is done** waits for its file and its row to be written.
- **The Clip source is read again before the write and before the row**, as the **Frame fill** does with a Still. If it changed in between, the file just written is removed.
- **A clip file deleted by hand isn't made again**: its row still names the right video. The page shows its still.
- **A title deleted during its own cut** may leave a **Stranded folder** on Windows if its video was a copied one, as deleting a film while it plays does today.

### Phases

1. **Prototype.** The clip layer on the two pages, the Settings row and its state; `COMPONENT-SPEC.md`, whose _No motion, no blur_ becomes _no motion but the Backdrop clip's; no blur_.
2. **One movie, end to end.** The cut, the table, the Setting and its row, the sweep on start and on the switch, the page. Demo: switch on, open Solo, its clip fades in.
3. **Series.** The first episode as the Clip source, and the Series page.
4. **The edges.** Library changes, a replaced video, a title deleted mid-cut, the component swap, the reset, the shutdown.
5. **The walk.** The end-to-end spec, a film played while the sweep runs, a real library timed, the documents.

### Documents

The glossary and the checklist's entry were written in the grill-me. CLAUDE.md and the README don't change. Step 74 is ticked only after the refactor.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: which titles have a clip, what a read answers, what is on screen. No server suite spawns a real FFmpeg; the component is the fake the playback suites already use. No test asserts on a hook's inner state.
- **The cut's arguments**, pure (prior art: `frameArgs`): the seek before the input, no audio, the fade, never enlarged.
- **`Playback.clip`** (prior art: the `frame` and `fitArt` suites): every reason for none, a non-zero exit with bytes written, the kill at the budget and on the signal, and the background option on the spawn.
- **The backdrop clips repository** (prior art: `unmeasuredVideos`): the Clip source per kind, specials last, an out-of-date clip answered `null` and listed again, a row gone with its title.
- **The Clip sweep** (prior art: `createQualitySweep`):
  - off, it does nothing; on, it goes in order;
  - a title added during a run is cut in that run;
  - a failure is asked once, and again after a stop or with a new video;
  - a start during a stop runs after it;
  - a title deleted or changed mid-cut leaves no row and no file.
- **Migration 22** (prior art: the `db.*` suites), and the reset suite's guard that every table is listed.
- **The routes** (prior art: `routes.qualityTags`, `routes.reset`): the Setting and its refusals, the two reads and no others, the sweep stopped before a component swap and a reset and started again after.
- **The Ordered shutdown** (prior art: its own suite): the sweep stopped after the listener closes and before the database does.
- **`useBackdropClip`**: off, unread, reduced motion, the 1.5 seconds, a page left before them.
- **`DetailBackdrop`** (prior art: its own suite): no video without a url, unseen until `playing`, unseen on an error.
- **`DisplaySection`** (prior art: the _Half-star rating filter_ cases): the row's copy, not drawn until the read lands, one press saves.
- **End to end**, a new `movingBackdrop.spec.ts` (prior art: `browseAndPlay.spec.ts`): a playable Die Hard; switch on; its page opens on the still and then the clip is playing; switch off, the still again.
- **Measured, not tested:** a film played while the sweep runs, with no dropped frames seen; the pace over a real library, over USB, and at below-normal priority.

## Out of Scope

- Sound.
- Choosing, redoing or deleting a clip by hand.
- Clips on cards, the Season page or the Playlist page.
- Clips in an Export or on the drive.
- Picking a good scene: nothing looks at the picture.
- Progress for the sweep.

## Further Notes

- **A clip may land on a dull, dark or frightening moment.** It is taken by position alone.
- **HDR films look a little pale**, as they do when converted for playing, and black bars inside a video show as bars.
- **1,000 titles come to about 1 GB** and, at the pace measured in the grill-me, under an hour. That pace was not measured on my parents' PC.
- **A title in no Library folder** tells no one when it is added, so its clip waits for the next change or the next start. So does one whose drive was unplugged.
- **A video replaced through the form by one of the same name** keeps the old clip, since only the path is compared.
- **This is the first background pass that costs real work**, and so the first with a `stop` that anything but the shutdown calls.
