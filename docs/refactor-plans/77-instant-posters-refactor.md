# Refactor plan: Instant posters, two suites back in UTF-8, the house's spelling in the new suites, and the docs that close step 59

> Source initiative: `instant-posters`, issue 729 (step 59).
> Shipped by issues 730 (a portrait poster fitted to 600), 731 (a poster
> card asks lazily) and 732 (the walk and the documents), `3ee1894b` to
> `c57d20ae`.
> Design log: `docs/design-logs/77-instant-posters.md`.
> PRD: `docs/PRDs/77-instant-posters.md` (729). Plan:
> `docs/PRDs/77-instant-posters-plan.md`.
> Handoff: none amended (log 77 Q2).
> This is the initiative's closing round. It ticks **Instant posters** and
> closes 729. Filed as issue #734.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`instant-posters` shipped every phase of its plan. `PORTRAIT_BOX` is 600,
so every image write (`storeNamed`, `storeUpload`, `copyIn`) fits a poster
to the 300px detail frame at 2x, and the **Art sweep** refits each held
poster and **Season poster** once on the next start; `Artwork` takes
`lazy`, `PosterCard` passes it, and the detail posters, the **Continue
card** and the **Season card** stay eager. The walk (732) measured it: 29
posters asked on the Movies overview's first paint instead of 420, and
Back drawing every card in view within 38 to 123 ms with no image request.

At `c57d20ae` the full suite has **13467 tests passing across 961 files**
(one skipped), and `tsc -b --force` is clean. `eslint` over every code file
the initiative touched reports **0 errors and 3 warnings**, all three
non-null assertions in `SeriesDetail.test.tsx` older than this initiative.

The design held and the shipping code is the two lines log 77 named: a
constant and a boolean prop read only in `image` mode, beside `poster` and
`image`. What is left is in the suites' and docblocks' spelling, and in
the documents a closing round always writes. Every finding below was
checked against the code at `c57d20ae`.

### 1. Two suites no longer UTF-8

- **`createArtSweep.test.ts` and `createMedia.fitStored.test.ts` each carry
  a raw Windows-1252 byte** (`0x97`, an em dash) in the phase comment 730
  added (`// 77 � Instant posters, Phase 1 (issue #730)`). Every other
  character in both files is UTF-8, so each is now a file of no encoding
  at all: `file` reads it as _Non-ISO extended-ASCII_, an editor shows a
  replacement glyph, and `grep` calls it binary. They are the only two
  tracked source files in that state. Vitest still runs them because the
  byte sits in a comment.

### 2. The new suites' spelling

- **The phase headers use the em dash** (`// 77 — Instant posters, Phase 2:
"the lazy card" (issue #731).`, and the same in `Artwork.test.tsx`,
  `MovieDetail.test.tsx` and `SeriesDetail.test.tsx`), where the house's
  header since log 71 is `76, Whole add, Phase 3 (issue #718): …` and the
  repo adds no new em dash.
- **The new `describe` titles use the em dash too**: `PosterCard — the
Lazy poster`, `Artwork — the Lazy poster`, `MovieDetail — the poster
frame is never lazy`, `SeriesDetail — the poster frame is never lazy`.
  In both detail suites every neighbouring block is `MovieDetail: …` /
  `SeriesDetail: …`; the colon is also the form the repo uses for every
  title it has added since the em dash was retired.

### 3. Ragged and inexact docblocks

- **Two comment lines 730 edited run past 80 columns**: the
  `createEnrichment.fittedArt` header (95) and the `artBox` suite's
  header (82), each with `(77, issue #730)` inserted without rewrapping.
- **`PosterCard`'s docblock says its poster is asked for _down the
  overview_.** A Poster card is drawn on the **Genre page**'s grid too,
  which is no overview; `Artwork`'s docblock, `COMPONENT-SPEC.md` and the
  glossary all say a grid or the page. The docblock should say what the
  spec says: _down a grid or along a row_.

### 4. The documents

- **The release checklist has no step for this initiative**, where each
  initiative that changed what is stored or drawn on the installed app
  added one (prior art: _Poster pick_, _Whole add_). The upgrade from
  v0.18.0 is the case only the installed app shows: a library whose
  posters were stored at 780 is refitted on the first start.
- **The build has no journal entry**, and the feature checklist's row reads
  ⬜ Planned with step 59 still 🔜, its full description and the walk's
  numbers inline, where every done step is one line and a link.

The README is untouched: no top-level folder or rule changes. CLAUDE.md
says nothing about the Art box or lazy loading and stays as written. The
glossary already carries log 77's section and its _Card poster_ note; the
older **Art box** row (780) is log 72's moment, amended by log 77's
(updated) row, as the glossary always does. `tmdbClient`'s `IMAGE_BASE`
docblock names no width (log 77 Q9 asked only if it did).

### Found while planning, filed apart

The walk could not draw the 419px card because **the Genre page throws in
the built app** (_useGenreTitles must be used within a
GenreTitlesProvider_), though `GenrePage` wraps every consumer in the
provider in source. It predates this initiative and is a behaviour fix, so
it is issue 733, a `fix:` of its own, as plan 76 split 727 out; this round
does not touch it.

## Solution

One round in three groups, each commit leaving the suite green and the
typecheck clean:

1. **The suites' spelling**: the two files back in UTF-8 with the house's
   header, and the em dashes out of the new headers and `describe` titles.
2. **The docblocks**: the two over-wide lines rewrapped, and `PosterCard`'s
   docblock saying a grid or a row.
3. **The documents**: the release checklist's step, the build's journal
   entry, and the entry and ticks that close step 59 and issue 729.

## Commits

Every commit is `refactor:` (or `docs:` where it says so), titled
`refactor: [instant-posters] issue #<n> <description>` with `<n>` this
plan's issue. Each runs the suites of the units it touches; each group
ends on the full suite and `tsc -b --force`. No test is added, removed,
weakened or changes its claim: a `describe` or `it` title and a comment
are not a claim.

### Group 1: the suites' spelling

1. **Two suites back in UTF-8.** In `createArtSweep.test.ts` and
   `createMedia.fitStored.test.ts`, the phase comment 730 added reads
   `77, Instant posters, Phase 1 (issue #730): …`, the house's header,
   with the stray byte gone, and nothing else in either file changes (the
   older `72 — Seamless art` header stays: it is valid UTF-8 and older
   than this initiative). Each file then reads as UTF-8 text, which the
   commit's check proves (`file` on both, and `git diff --stat` touching
   one line each). Written with the Edit tool, never a shell rewrite, so
   no line ending and no other byte moves.

2. **The new headers and titles without the em dash.** The phase headers
   in `PosterCard.lazy.test.tsx`, `Artwork.test.tsx`,
   `MovieDetail.test.tsx` and `SeriesDetail.test.tsx` read `77, Instant
posters, Phase 2 (issue #731): …`; the four new `describe` titles read
   `PosterCard: the Lazy poster`, `Artwork: the Lazy poster`,
   `MovieDetail: the poster frame is never lazy` and `SeriesDetail: the
poster frame is never lazy`. Only lines this initiative added change;
   the older `Artwork — the Default poster` and its kin wait for the
   repo-wide pass. Every test runs under its new title and passes.

### Group 2: the docblocks

3. **The two over-wide lines rewrapped.** The `createEnrichment.fittedArt`
   header and the `artBox` suite's header rewrapped to 80 columns, no
   word changed.

4. **`PosterCard`'s docblock says a grid or a row.** _Its poster is a
   **Lazy poster**: asked for only as the card nears the viewport, down a
   grid or along a row_, the spec's words, true of the overview, the
   Genre page and every carousel.

### Group 3: the documents

5. **`docs:` the release checklist knows the Instant posters.** One step
   after _Whole add_: on a machine upgraded from v0.18.0 whose library was
   synced there, start the app once and wait a minute: every `poster.*`
   and `S<nn>-poster.*` under `%APPDATA%\FamilyFlix\media\` is 600 wide
   (its Properties → Details), every backdrop still 1920; a second start
   rewrites none (their modified times hold). Then open the Movies
   overview, open a title, press Back: every card in view draws its
   poster at once, with no gradient flash, at the top and well down the
   all-titles grid.

6. **`docs:` the build's journal entry.** _2026-11-29: Instant posters, the
   build (issues 730 to 732)_, placed before this round's: what each slice
   shipped, the walk's checks as 732's commit records them (the 510
   refitted, the second start that rewrote none, 29 posters on first
   paint, Back at 38 and 123 ms with no request, the Series overview, 1.25x
   and 1.5x at most 447 device px), the plan's two amended bullets (posters
   were already fitted, so the box changed and not the path; the cache
   keeps revalidating, measured and not needed), and the judgement calls a
   later session needs: `lazy` is opt-in so a first paint is never
   deferred, no `decoding` hint, and a held 780 poster is re-encoded once
   with no way back short of a new Sync or pick. Its counts are this
   plan's at `c57d20ae`; it names the Genre page issue as the walk's one
   finding outside the initiative.

7. **`docs:` step 59 is done.** The feature checklist's row reads ✅ Done;
   step 59 becomes one line and a link, as step 58 is (_59. ✅ **Instant
   posters**: every Poster card in view paints with its poster, on the
   overview's first open and on Back
   ([log 77](design-logs/77-instant-posters.md))._), and its bullets go,
   their numbers kept in the journal. The dev journal gains this round's
   entry: counts before and after, what each group changed, and the
   follow-ups below. The commit's body closes 729.

## Decision Document

- **A source file is UTF-8.** A byte of another encoding in a comment is a
  defect even when the suite passes: it turns the file into one no tool
  reads as text. The fix touches the one comment, by the Edit tool.
- **A suite's header is `<log>, <Initiative>, Phase <n> (issue #<n>):`**,
  the house's form since log 71; a `describe` title is `<Unit>: <what>`,
  as each detail suite's neighbours are. No new em dash, in prose, a
  comment or a title.
- **Only the initiative's own lines are respelled.** The older em dashes
  around them (`72 — Seamless art`, `Artwork — the Default poster`,
  `PosterCard.quality`'s header) belong to the repo-wide pass the
  maintainer planned, not to this round.
- **A docblock says what the spec says.** `PosterCard`, `Artwork`,
  `COMPONENT-SPEC.md` and the glossary name the same reach: a grid or a
  row.
- **Behaviour changes go to their own issue.** The Genre page's throw in
  the built app is a `fix:` with its own RED test; nothing here moves it.
- **Unchanged, as settled by log 77 or as built:** `PORTRAIT_BOX` and
  `LANDSCAPE_BOX`; `artBox`; `createMedia`, `createArtSweep`,
  `Playback.fitArt` and `heldArt`; `Artwork`'s `lazy` prop, its name, its
  `boolean` type, its default and its `loading={lazy ? 'lazy' :
undefined}`; `PosterCard` passing it; `ContinueCard`, `SeasonCard` and
  both detail pages eager; the image route and its revalidation;
  `warmArt`; the four suites' twin "no loading or decoding attribute"
  checks, each in its own unit's suite as the house keeps them; the
  prototype; COMPONENT-SPEC; the glossary; CLAUDE.md; the README.
- **No route, no wire, no schema, no visible change.**

## Testing Decisions

- A good test drives a unit through its public face and checks what comes
  out: the width a picture is asked at and the bytes kept under its name,
  the `loading` attribute on a card's `<img>` and its absence on a first
  paint. It never checks how a comment is spelled or how a title reads.
- **No test changes its claim.** Commits 1 and 2 change comments and
  titles only; the suites they touch (`createArtSweep`,
  `createMedia.fitStored`, `PosterCard.lazy`, `Artwork`, `MovieDetail`,
  `SeriesDetail`) run and pass with the same tests and the same
  assertions. Prior art: whole-add's commit 13 and poster pick's group 1,
  which changed no test.
- **Commit 1's extra check** is the encoding itself: `file` reads both
  suites as UTF-8 text afterwards, and the diff is one line per file.
- **Group 3 touches no shipping code.** The full suite and
  `tsc -b --force` close each group, and `eslint` over the touched files
  ends with no error and no warning from this initiative.
- **No walk.** Nothing drawn, fetched or stored changes; 732's walk
  stands. The release checklist's new step is the next release's to run.

## Out of Scope

- **The Genre page's throw in the built app**: issue 733, a `fix:` of its own.
- **The repo's older em dashes**, in suites, docs and `describe` titles
  this initiative did not write: the maintainer's repo-wide pass.
- **A guard against non-UTF-8 sources** (a lint-staged check, an
  `.editorconfig` charset): worth weighing, but a tooling change of its
  own, not this initiative's; the journal names it as a follow-up.
- **A shared test helper for "no loading or decoding attribute"**: four
  short checks in four units' suites, each reading its own frame, as the
  house keeps a unit's claims in its own suite.
- **The 3 older lint warnings** in `SeriesDetail.test.tsx`.
- **Everything log 77 put out of scope**: a cache lifetime, a Card poster,
  a virtualized grid, warming the overview, the Continue and Season cards'
  art.

## Further Notes

- Groups 1 and 2 are independent, and the commits inside each are in any
  order. Group 3's commits 6 and 7 come last, since 7 records this round's
  counts.
- **Follow-ups for the journal**: issue 733 (the Genre page); a guard against
  non-UTF-8 sources, to weigh; and the next release runs the checklist's
  new Instant posters step on the installed app.
- Seven commits; the build was a constant, a prop and a walk, and the round
  is two files' encoding, the house's spelling in the suites the build
  added, two docblocks, and the documents a closing round always writes.
