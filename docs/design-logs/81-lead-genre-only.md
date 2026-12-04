# 81: Lead genre only

> **Initiative:** `lead-genre-only`
> **PRD:** none yet; step 63 of the build order
> **Handoff:** none; phase 1 amends `page.SettingsPage.dc.html` and
> `COMPONENT-SPEC.md`'s SettingsPage row first

This log is the `grill-me` session for **Main genre only** (step 63, issue
762, merged into this session and deleted), held against the code as it
stood on 2026-12-04 (`34db8d2d`). It is an immutable snapshot of that
moment. The session ran alone, and the maintainer approved every
recommendation in advance, asking that the codebase stay consistent with its
naming, code conventions, patterns and architecture, and that the switch keep
today's behaviour for a household that wants it and give the new one to a
household that wants that.

## Background

A title is in every genre it carries. A film filed Comedy, Action, Horror
sits in the Comedy, Action and Horror **Genre rows** on the **Browse home**,
on all three **Genre pages**, and in all three counts of the Genre pill and
of each _View all_. Log 80 made the **Genre order** mean something on the
Genre page: a **Genre chain** keeps the titles whose genres begin with the
page's Genre and the **Then pill** picks (`genreChainSql`, by rank, never by
the literal `position`).

The household asked, after **Genre pick** (issue 758) and **Genre with**
(issue 760), for a title to be under its first genre alone. The maintainer
has doubts and adds it anyway, as an option: today's behaviour stays the
default.

Where "in a genre" is decided today, per kind:

| Read                             | Movies (`library/browse/`) | Series (`library/series/browse/`) |
| -------------------------------- | -------------------------- | --------------------------------- |
| A row's or the page's titles     | `query.genre` subquery     | `SeriesNarrowing.genre` subquery  |
| Genre counts (rows, pill, total) | `listGenres` join          | its genre counts join             |
| The **Next genres**              | `listNextGenres(chain)`    | its sibling                       |

`createGenre.getGenre` takes its `total` from `listGenres` and narrows by
`genre: name`; `createHome` builds a row per `listGenres` entry. Both read
the browse slice, so the browse slice is where the rule lives.

## Problem

Give the household a switch, off by default, under which a title belongs to
its **Lead genre** alone, everywhere membership is decided, with every count
agreeing with what opens. Off, nothing changes.

## Questions and Answers

### The rule

1. **What does the switch change?** ✅ **Membership is the Lead genre.**
   Switched on, a title is "in" a genre only when that genre is first in its
   **Genre order**: log 80's chain rule applied before any pick. The
   Comedy, Action, Horror film is in the Comedy row and on Comedy's page,
   and under `Comedy with: Action` and `Comedy with: Action · and: Horror`;
   never under Action or Horror. ❌ "In its first two genres": a second rule
   to explain, and still two rows per title.

2. **Off by default?** ✅ **Yes.** Today's behaviour, every genre a title
   carries, stays the default and stays exactly as it is with the switch
   off; the maintainer turns it on for the household. ❌ On by default: the
   maintainer doubts it, and a library filed by hand in press order would
   reshuffle without anyone choosing it.

3. **What follows the switch?** ✅ Every read that decides membership, so
   no count disagrees with what opens: the home's **Genre rows** (Movies and
   Series: each title in one row only), the Genre pill's counts, _View all_'s
   count, the Genre page's grid and its **Genre count label** (the **Genre
   total**). Under the switch the Genre total equals the first Then pill's
   _Any_ count, which it does not today.

4. **What stays?** ✅ The **Other row** and its page (a title with no genre
   has no Lead genre either way); _All Genres_' total (`countMovies`, titles
   on the shelf); the **Next genres** and the Then pills (already a chain
   from the page's Genre, so already the rule); the search's genre arm (a
   search still matches a genre name at any place, log 80 Q17), so a search
   for "Horror" on the home still finds the film, in its Comedy row.

5. **A genre no title leads?** ✅ **It has no row and no pill option**, as
   an empty genre has none today: `listGenres` never returns a count of
   zero. A held `/genre/Horror` opens on a total of `0` and the empty state
   an emptied genre already draws (log 06 Q18). ❌ A 404 or a redirect: a
   bookmark stays a normal "nothing here".

### The setting

6. **Its name and copy?** ✅ The term is **Lead genre only** (code
   `leadGenreOnly`, stored as `lead-genre-only`), since **Lead genre** is
   already the glossary's word and _main genre_ is an alias it avoids. The
   row reads to a parent, as _Fill in ratings from TMDB_ does for **TMDB
   ratings**:

   - Title: _First genre only_
   - Line: _Show each title only under its first genre, so it sits in one
     row and on one genre page. Off, a title shows under every genre it's
     filed in._

   ❌ _Main genre only_: "main" is a judgement the app never makes; "first"
   is what it reads. ❌ _One genre per title_: reads as if the data changed.

7. **Where in Display?** ✅ **After _Show video quality_, before _Start
   on_**: with the other `Toggle` rows, the **Pill tabs** row staying last.
   Drawn only once the settings read lands (**Blank until it lands**), with
   no snackbar, as its siblings.

8. **One switch or one per kind?** ✅ **One, for Movies and Series.** The
   household thinks of a genre as one idea on both tabs, and Genre rows, the
   pill and the Genre page work alike for both (log 63). ❌ One each: two
   rows to explain for a rule with one meaning; the **Row view** is per tab
   because the tabs differ in size, and genre membership does not.

### Where it is read

9. **The server or the client?** ✅ **The server, per query**, as **TMDB
   ratings** is: `createBrowse` and `createSeriesBrowse` gain a thunk
   `leadGenreOnly: () => boolean` beside `tmdbRatings`, built in
   `library/index.ts` as `() => settingsRepository.settings().leadGenreOnly`,
   so a flip is read by the next request without a restart. No route, no
   wire type of a browse read and no browse feature learns of it. ❌ The
   client passing `?lead=1`: every browse call, the Genre pill's read and
   the `next` reads would carry it, and a stale tab would disagree with the
   setting.

10. **Does the client refresh after a flip?** ✅ **Nothing to add.** The
    browse screens hold no cache across mounts; leaving Settings remounts the
    home or the Genre page, which reads again, as after a **TMDB ratings**
    flip.

11. **Where does the SQL live?** ✅ **Beside the chain**, in
    `server/src/library/genreChainSql/`, shared by both kinds:
    `genreMemberSql(kind, name, leadGenreOnly)` answers today's any-place
    subquery off and `genreChainSql(kind, [name])` on; `genreCountsSql(kind,
leadGenreOnly)` answers today's join off and the rank-0 rows of
    `rankedGenresSql(kind)` grouped on. The two browses' inline any-place
    subqueries move into the first, so the clause is spelled once. ❌ A
    branch in `genre.ts` and `home.ts`: the counts live in `listGenres`, and
    the aggregates would have to agree with it by hand.

### The edges

12. **Should the Movie form reorder genres?** ❌ **Not in this step.** The
    known weakness stays: a title added by hand takes its chips' press
    order, so it can land under an unexpected genre with the switch on. The
    **Library sheet**'s Genres cell remains the hand reorder (log 80 Q3);
    a drawn order in the form needs a prototype of its own.

13. **The Library sheet, Export and Sync?** ❌ **Untouched.** The switch is
    a way of reading the held order, never written into a title; a sheet
    and an Export carry every genre in held order, on or off.

### Proof and documents

14. **What proves it?** ✅ `genreChainSql.test.ts`: `genreMemberSql` and
    `genreCountsSql` both ways. The browse suites, both kinds: with the
    switch on, a Comedy, Action, Horror title is listed under Comedy alone,
    and `listGenres` counts it once; off, as today. `home.test.ts` and the
    series rows: one row per title on. `genre.test.ts`: the total equals the
    grid. `settings.test.ts`: the flag's default, write and read. The route:
    `POST /api/settings/lead-genre-only` echoes a boolean and refuses
    anything else, as `tmdb-ratings`. `DisplaySection.test.tsx`: the row is
    blank until the read lands, and a press saves.

15. **Which documents change?** ✅ This log; the checklist (step 63
    grilled); the glossary (a **Lead genre only** section). At phase 1,
    `page.SettingsPage.dc.html` (the row) and `COMPONENT-SPEC.md`'s
    SettingsPage row; the docblocks of `listGenres`, `createHome`,
    `createGenre` and `DisplaySection` at build. CLAUDE.md does not change.

## Design

### Chosen and rejected

- ✅ Membership is the Lead genre under the switch; ❌ the first two.
- ✅ Off by default, today's behaviour untouched; ❌ on by default.
- ✅ One switch for both kinds; ❌ one per tab.
- ✅ Read on the server per query, as TMDB ratings; ❌ a query parameter.
- ✅ The clause and the counts beside the chain SQL; ❌ branches in the
  aggregates.
- ✅ The sheet as the reorder; ❌ a reorder control in the form now.

### Types

```ts
// src/types/settings.ts
/** _First genre only_ until the household turns it on: off. */
export const DEFAULT_LEAD_GENRE_ONLY = false;

export interface Settings {
  // ...
  /** Whether a title is in its **Lead genre** alone (_First genre only_). */
  leadGenreOnly: boolean;
}
```

### Server

```ts
// server/src/library/genreChainSql/genreChainSql.ts
/** A title in genre `name`: at any place, or, `leadGenreOnly`, first. */
export function genreMemberSql(
  kind: 'movie' | 'series',
  name: string,
  leadGenreOnly: boolean
): { clause: string; params: unknown[] };

/** Each populated genre and its titles, busiest first then A to Z. */
export function genreCountsSql(
  kind: 'movie' | 'series',
  leadGenreOnly: boolean
): string;

// server/src/library/browse/browse.ts (and series/browse/browse.ts)
export function createBrowse(
  db: SqliteDatabase,
  reader: MovieReader,
  tmdbRatings: () => boolean,
  leadGenreOnly: () => boolean
): Browse;
```

| Unit                               | Where                                          | What                                         |
| ---------------------------------- | ---------------------------------------------- | -------------------------------------------- |
| `Settings` (ch.)                   | `src/types/settings.ts`                        | `leadGenreOnly`, `DEFAULT_LEAD_GENRE_ONLY`   |
| `createSettings` (ch.)             | `server/src/library/settings/`                 | `lead-genre-only` flag, `setLeadGenreOnly`   |
| `genreMemberSql`, `genreCountsSql` | `server/src/library/genreChainSql/`            | the two reads, both ways                     |
| `createBrowse` (ch.), both kinds   | `server/src/library/browse/`, `series/browse/` | the thunk; the genre clause and counts by it |
| `createSqliteStorage` (ch.)        | `server/src/library/index.ts`                  | builds the thunk; exposes `setLeadGenreOnly` |
| route (new)                        | `server/src/routes/index.ts`                   | `POST /api/settings/lead-genre-only`, a flag |
| `saveLeadGenreOnly` (new)          | `src/App/saveLeadGenreOnly/`                   | `postValue` with a boolean echo              |
| `DisplayPreferenceProvider` (ch.)  | `src/App/`                                     | lands, holds and saves it as `tmdbRatings`   |
| `DisplaySection` (ch.)             | `src/features/settings/DisplaySection/`        | the _First genre only_ row                   |

### Frontend

The client only stores and draws the setting; no browse unit reads it.

```mermaid
flowchart LR
  ROW["DisplaySection: First genre only"] --> PROV["DisplayPreferenceProvider"]
  PROV --> SAVE["saveLeadGenreOnly"] --> API["POST /api/settings/lead-genre-only"]
  API --> REPO["settings: lead-genre-only"]
  REPO --> THUNK["leadGenreOnly()"] --> BROWSE["browse, both kinds"]
  BROWSE --> HOME["Genre rows, pill counts"]
  BROWSE --> PAGE["Genre page, Genre total"]
```

## Implementation Plan

1. **Movies, end to end.** The prototype's row amended first; the setting
   stored, its route, `saveLeadGenreOnly`, the provider and the Display row;
   `genreMemberSql` and `genreCountsSql` read by the movie browse, so the
   Movies rows, the pill's counts, _View all_ and the Genre page follow the
   switch.
2. **Series alike.** The series browse reads the same thunk and helpers;
   the Series tab's rows, pill and Genre page follow.
3. **Walk it live.** The dev library plus a title filed Comedy, Action,
   Horror: switch on, it sits in Comedy only, on both tabs; the counts match
   what opens; switch off, as before.

## Trade-offs

- **Easier:** a household that wants one shelf per title has it with one
  press; the Genre total and the first Then pill's _Any_ agree under it; the
  rule is log 80's chain, not a new one.
- **Harder:** one more flag through the two browses' genre reads, so each
  genre query has two shapes to keep in step and test; under the switch a
  title filed in an odd order is found under that first genre only.
- **Kept as is:** the default behaviour; the Other row; the search's genre
  arm; the Then pills; the sheet, Export and Sync.
- **Out of scope:** a genre reorder control in the Movie form (it needs a
  prototype of its own); a switch per tab; step 64's Playwright specs.
