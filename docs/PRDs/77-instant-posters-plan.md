# Plan: Instant posters, every card's art there on Back

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/729

Every **Poster card** in view paints with its poster, on the overview's first
open and on every Back. A poster is kept at 600 wide, the 300px detail frame
at 2x, through the one **Art fit** path every image write already takes, and
the **Art sweep** refits the held ones on the next start. A grid or carousel
card asks for its poster only once it nears the viewport (a **Lazy poster**).
Nothing drawn changes. The spec is design log 77; the prototype is not
amended.

## Running the phases

**Every phase is AFK and runs under `issue-loop`, in order. There is no HITL
phase.** The agent walks phase 3 itself in the shell. Log 77 settled every
decision, so none is left open.

- The phases follow log 77's _Implementation Plan_ one to one.
- **Phases 1 and 2 each start from their own RED test** (`tdd`). They touch
  separate halves of the code (the server's Art box, the client's card) and
  depend on nothing in each other. Phase 3's documents are proved by the walk
  and a green suite.
- **Every existing test stays green after every phase.** The Poster card's
  art, quality tag and warm suites stay unchanged, which proves nothing drawn
  changes. `createMedia`, `createArtSweep`, `Playback.fitArt` and `heldArt`
  gain no code: only the suites that pin 780 move to 600.
- The glossary's terms (**Lazy poster**, the updated **Art box** and **Poster
  card**) were written in the grill-me. The checklist's step 59 row stays 🔜
  until the refactor. The README is not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: none new, none changed. `/api/images` keeps `max-age=0` with an
  ETag (log 72 Q13): no lifetime, no version in the url, no hashed names.
- **Schema**: no migration. Every picture keeps its name; no row, **Library
  sheet** or **Export** changes.
- **Dependencies**: none new.
- **The Art box**: `PORTRAIT_BOX` is 600 (was 780); `LANDSCAPE_BOX` stays 1920. It is the one constant every image write and the Art sweep read; no
  caller, and no TMDB path, fits art on its own. TMDB still downloads
  `original`.
- **One stored picture per poster**: the card and the detail frame draw the
  same file. No **Card poster**, no second copy, no route to choose one.
- **Key models**:
  - `Artwork` gains `lazy?: boolean`, read only in its `image` mode, where
    its `<img>` gets `loading="lazy"`. Unset by default, and then no
    `loading` attribute is written. A background layer ignores it.
  - `PosterCard` always passes `lazy`. Every other `Artwork` caller (the
    detail poster frames, the **Continue card**, the **Season card**) leaves
    it unset.
  - No `decoding` hint anywhere.
- **Not built**: a virtualized grid, a warm of the overview's posters through
  `warmArt`, lazy art on the Continue or Season cards.

---

## Phase 1: A poster at 600 wide

**User stories**: 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 35, and 29 and 31
as kept

### What to build

`PORTRAIT_BOX` moves from 780 to 600, its docblock "the 300px detail poster
frame at 2x". Nothing else on the server changes: a Sync's poster, a form's
portrait upload, a Season poster from a Sync, a Season choice or a form, and
an imported or rescanned `poster.jpg` all pass the existing fit on write and
land at most 600 wide. On the next start the Art sweep finds every held
780-wide poster and Season poster over its box and refits it, once, offline,
under its own name. Backdrops and **Stills** stay at 1920.

### Acceptance criteria

- [ ] The Art box answers 600 for a portrait picture over 600 (601 included)
      and `null` for one 600 wide or under; a landscape picture is still
      fitted to 1920.
- [ ] Media's fit-named and fit-stored suites ask a portrait poster at 600,
      JPEG and PNG, and keep the fitted bytes under the same name.
- [ ] The Art sweep's suite refits a held 780 poster and a held Season poster
      to 600 on a start, and leaves a picture already within its box
      untouched; a second start does no work.
- [ ] Enrichment's fitted-art suite stores a Sync's poster 600 wide and its
      backdrop 1920, under the same names.
- [ ] No new code in Media, the Art sweep, `fitArt` or `heldArt`; the image
      route's headers are unchanged.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 2: The lazy card

**User stories**: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17, 18, 32,
33, 34

### What to build

`Artwork` gains `lazy`, documented as "In `image` mode, ask for the url only
once the frame nears the viewport (`loading="lazy"`). A card in a long grid
or row sets it; a frame that is its page's first paint leaves it unset."
`PosterCard` passes it, so every card on the Movies and Series overviews, in
their rows and their grids, asks for its poster once it nears the viewport,
down the page or along its row. The rows and grids themselves are untouched.
A title with no poster keeps its **Default poster**, a broken one keeps
falling back, and scroll restore and the carousels' arrows work as before.

### Acceptance criteria

- [ ] `Artwork` in `image` mode with `lazy` renders an `<img>` with
      `loading="lazy"`; without it, an `<img>` with no `loading` attribute;
      with `lazy` and no `image`, no `<img>` and the background layer
      unchanged.
- [ ] A Poster card's `<img>` carries `loading="lazy"`; its existing art,
      quality tag and warm suites pass unchanged.
- [ ] The movie and series detail posters' `<img>` carry no `loading`
      attribute; the Continue card and the Season card are unchanged.
- [ ] No `decoding` attribute is written anywhere.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: Walk it live, then the documents

**User stories**: 15, 16, 30, and all the others checked live

### What to build

The acceptance walk in the shell (`npm run electron:dev`), done by the
agent on a library of over 400 titles (the fixture and `db:seed-series`, or a
copy of a large one), followed by the documents. The walk:

1. After a start, the media directory's posters and Season posters read 600
   wide; backdrops and Stills still read 1920. A second start refits nothing.
2. Open the Movies overview: the cards in view paint with their posters, and
   DevTools shows image requests only for the cards in reach, not the 400+.
3. Open a card, press Back: the cards in view paint with their posters, the
   scroll position is restored, and the image requests and first paint are
   read in DevTools (log 77 Q7).
4. Scroll down and along a carousel row: the next posters are asked for as
   they near the screen; the arrows still work.
5. The same on the Series overview; the movie and series detail posters draw
   at once and stay sharp at 1.25x and 1.5x, as does a card drawn 419px wide.

If the cards in view on Back still wait on revalidation, the cache is
reopened in a grill-me rather than changed here; the walk records what it
measured either way.

Then the documents: `COMPONENT-SPEC.md`'s `PosterCard` (its poster asked
lazily) and `Artwork` (`lazy`), the docblocks of the Art box, `Artwork` and
`PosterCard`, and the checklist's step 59 entry rewritten to what shipped.

### Acceptance criteria

- [ ] Each of the walk's five checks passes in the shell, and the Back
      measurement is recorded on the issue.
- [ ] `COMPONENT-SPEC.md` and every changed unit's docblock describe the new
      face. The README and the handoff are untouched.
- [ ] The checklist's step 59 entry describes the initiative and stays 🔜.
- [ ] The full suite and the typecheck (`--force`) are green.
