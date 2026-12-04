# Refactor plan: Lead genre only, the lead clause as a chain of one, the switch passed as its sibling is, the row drawn as its siblings, the house's spelling, and the docs that close step 63

> Source initiative: `lead-genre-only`, issue 763 (step 63).
> Shipped by issues 764 (the prototype amended), 765 (the switch, stored
> and drawn), 766 (movies follow the switch), 767 (series alike) and 768
> (the walk and the documents), `7c5821cc` to `4faeb351`.
> Design log: `docs/design-logs/81-lead-genre-only.md`.
> PRD: `docs/PRDs/81-lead-genre-only.md` (763). Plan:
> `docs/PRDs/81-lead-genre-only-plan.md`.
> This is the initiative's closing round. It ticks **Lead genre only** and
> closes 763. Filed as issue #769.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.
> Numbered 81 for its design log, beside `81-genre-filter-removal`, as the
> two plans of log 37 share theirs.

## Problem Statement

`lead-genre-only` shipped every phase of its plan, and 768's walk passed
all six checks on a scratch library. _First genre only_ sits in Settings,
Display, between _Show video quality_ and _Start on_; it is stored as
`lead-genre-only`, written by `POST /api/settings/lead-genre-only`, and read
by both browses per query through a `leadGenreOnly` thunk beside
`tmdbRatings`. `genreMemberSql` and `genreCountsSql` sit beside the chain
in `genreChainSql/`, so the Genre rows, the pill's counts, _View all_ and
the Genre page agree under the switch, Movies and Series alike.

Read against its siblings (**TMDB ratings**, _Show video quality_, log 80's
chain), the build left six things a later session would trip over.

### 1. The lead clause is spelled twice

Log 81 Q11 decided that `genreMemberSql(kind, name, true)` answers
`genreChainSql(kind, [name])`: membership under the switch _is_ log 80's
chain of one. The build wrote the on-branch out by hand, a second copy of
the chain's term (`r.name = ? AND r.rank = 0` beside the chain's
`r.name = ? AND r.rank = ?`). Two spellings of one rule drift.

### 2. The switch is optional where its sibling is required

`createBrowse` and `createSeriesBrowse` take `tmdbRatings: () => boolean`
as a required parameter, and `leadGenreOnly: () => boolean = () => false`
as a defaulted one. The default exists only so three older test call sites
(`genre.test.ts` once, `seriesSeed.test.ts` twice) did not have to spell a
fourth argument. Production always passes it, so the default hides a
forgotten wire instead of failing the typecheck.

### 3. The series clause takes the switch last, defaulted

The movie browse's `buildListQuery(query, tmdbRatings, leadGenreOnly)`
takes the switch beside the ratings flag. The series twin is
`seriesWhere(query, tmdbRatings, narrowing = {}, leadGenreOnly = false)`:
the flag trails an optional options object and defaults to off, so two of
its three callers silently read "off". They narrow by no genre today, so
nothing is wrong yet; the next caller that narrows will be.

### 4. The genre counts statements are shaped two ways

The movie browse holds `selectGenreCounts = { off, on }` and picks in
`listGenres` through a local `statement`. The series browse holds
`selectSeriesGenreCountsBy = { off, on }` and picks in a
`seriesGenreCounts()` reader with a different expression. Same idea, two
names (`…By` is new to the codebase) and two shapes.

### 5. The row is drawn differently from its siblings

Log 81 Q7 says the row is drawn _as its siblings_, **Blank until it
lands**, and the prototype's comment for it is word for word the one on
_Show video quality_. Every other Display row draws its title and line at
once and leaves out only its control until the settings read lands. The
_First genre only_ row leaves out the whole row, so the card's height
jumps when the read lands, and its docblock and its test
(`is absent while the read is pending`) record the divergence as if it were
the rule.

### 6. The new lines' spelling and the documents

- **Nine new em dashes**: the headers of `settings.test.ts`,
  `routes.settings.test.ts` and `saveLeadGenreOnly.test.ts` read
  `81 — Lead genre only, Phase 2 …`, where log 80's suites read
  `80, Second genre, Phase <n> (issue #<n>): …`; the `describe` titles
  `library: leadGenreOnly / setLeadGenreOnly — …` and
  `GET /api/settings — leadGenreOnly` (its newest siblings read
  `GET /api/settings: startTab`); two `it` titles in
  `settings.test.ts`; and two in `saveLeadGenreOnly.test.ts`'s docblock.
- **The new server suites' `describe` titles** read as sentences (`the
movie browse with Lead genre only on`, `the series rows with Lead genre
only off`, `All Genres’ total`), where the house's title is
  `<unit>: <what>` (`library: listNextGenres`, `series browse: the Genre
chain`, `series rows: getSeriesRows`).
- **Seven comment lines past 80 columns**: `home.ts`'s docblock (81),
  `routes.settings.test.ts`'s header (two at 82),
  `DisplayPreferenceProvider.leadGenreOnly.test.tsx`'s household docblock
  (82), `DisplayPreferenceProvider`'s docblock (97),
  `useDisplayPreference`'s docblock (101) and `DEFAULT_LEAD_GENRE_ONLY`'s
  docblock (85).
- **`DEFAULT_LEAD_GENRE_ONLY` sits between the TMDB ratings and quality
  defaults**, where `Settings`, `makeSettings` and the types barrel all
  order it after _Show video quality_.
- **The release checklist has no Play step** for the initiative, the build
  has **no journal entry**, and the feature checklist's step 63 reads ⏳
  in full.

The README is untouched: no top-level folder or rule changes. CLAUDE.md
does not change (log 81 Q15). The glossary already carries log 81's
section, and the prototype was amended by 764.

## Solution

One round in four groups, each commit leaving the suite green and the
typecheck clean:

1. **One spelling, one shape on the server**: the lead clause delegates
   to the chain, the switch is required wherever `tmdbRatings` is,
   `seriesWhere` takes it where `buildListQuery` does, and the two counts
   statements share a name and a shape. No behaviour changes.
2. **The row drawn as its siblings**: title and line at once, the `Toggle`
   blank until the read lands. The one visible change of the round, and
   the one test claim that changes.
3. **The house's spelling**: comments to 80 columns, the default in its
   place, the headers and `describe` titles.
4. **The documents**: the release checklist's step, the build's journal
   entry, and the entry and ticks that close step 63 and issue 763.

## Commits

Every commit is `refactor:` unless it says otherwise, titled
`<type>: [lead-genre-only] issue #769 <description>`. Each runs the
suites of the units it touches; each group ends on the full suite and
`tsc -b --force`. No test is removed or weakened, and none but commit 5's
changes its claim: a `describe` title, a comment, a header and the
arguments a call spells for an unchanged request are not a claim.

### Group 1: one spelling, one shape on the server

1. **The lead clause is the chain of one.** `genreMemberSql`'s on-branch
   answers `genreChainSql(kind, [name])`, so the rank term is spelled
   once; its docblock says so, citing log 81 Q11. The off-branch, today's
   any-place subquery, is unchanged. Its parameters become the chain's
   (the name, then rank 0), which both browses already spread into their
   own. Runs `genreChainSql.test.ts` and the six `leadGenreOnly` suites;
   their behavioural claims, including the gap-in-positions case, hold
   unchanged.

2. **The switch is required, as `tmdbRatings` is.** `createBrowse` and
   `createSeriesBrowse` drop the `= () => false` default; their
   `@param` lines already describe it as `tmdbRatings`' twin. The three
   older call sites spell `() => false` beside the ratings flag they
   already pass. Runs `genre.test.ts` and `seriesSeed.test.ts`.

3. **`seriesWhere` takes the switch where `buildListQuery` does.** Its
   signature becomes the query, the ratings flag, the switch, then the
   optional **narrowing**, none of it defaulted but the narrowing; all
   three callers pass `leadGenreOnly()`, read per query as `tmdbRatings()`
   already is beside it. Its docblock's _With Lead genre only on_ sentence
   stays. Runs the series browse suites.

4. **One shape for the genre counts statements.** The series pair is
   named `selectSeriesGenreCounts`, its pre-initiative name, as the movie
   pair kept `selectGenreCounts`; both browses choose between `on` and
   `off` with the same expression, the movie browse in `listGenres`, the
   series browse in its `seriesGenreCounts` reader (it has three readers,
   so it keeps its one place to choose). Runs both browse suites and
   `home.leadGenreOnly.test.ts`.

### Group 2: the row drawn as its siblings

5. **`fix:` the _First genre only_ row draws as its siblings.** The test
   first, in the same commit: `DisplaySection: First genre only, the row`'s
   pending case claims what _Show video quality_'s does (the title and
   line are drawn while the read is pending; the switch is not, and is
   once it lands), and the suite's other cases stand. Then the component:
   the row is always drawn and only its `Toggle` waits on `null`, as the
   three rows above it do. The docblock loses _First genre only leaves out
   its whole row until then_. Runs `DisplaySection.test.tsx` and the
   Settings page suite. The prototype and COMPONENT-SPEC already describe
   it this way and do not change.

### Group 3: the house's spelling

6. **Comments to 80 columns, the default in its place.** The seven lines
   of finding 6 are rewrapped, their words unchanged but where a line
   names the members it lists. `DEFAULT_LEAD_GENRE_ONLY` and its docblock
   move after `DEFAULT_QUALITY_TAGS`, the order of `Settings`. Runs the
   typecheck only: no code moves.

7. **The suites' headers and titles in the house's spelling.** The three
   headers read `81, Lead genre only, Phase 2 (issue #765): …`. The em
   dashes in `describe`, `it` and docblock text become a colon or a
   comma. The server suites' `describe` titles take the house's
   `<unit>: <what>`: `library: listMovies under Lead genre only`,
   `library: getHome under Lead genre only`, `library: getGenre under
Lead genre only`, `series browse: …`, `series rows: …`, each keeping
   its on, off and flip distinction after the colon. Runs every touched
   suite; the test count is unchanged.

### Group 4: the documents

8. **`docs:` the release checklist knows Lead genre only.** One step after
   _Second genre_ in _Play_, on the installed app over the family's
   library: in Settings, Display, _First genre only_ is off between _Show
   video quality_ and _Start on_; turn it on with no snackbar; on the
   Movies home a title filed in several genres sits in its first genre's
   row alone, and the Genre pill's counts match each _View all_; a Genre
   page's total equals its first _Then_ pill's _Any_; a search for a later
   genre still finds the title, in its first genre's row; the Series tab
   follows; after a restart the switch holds; off, every genre is back.

9. **`docs:` the build's journal entry.** _2026-12-04: Lead genre only,
   the build (issues 764 to 768)_, placed before this round's: what each
   slice shipped; the walk as 768's issue records it (six checks passed
   on a scratch library with Grin and Laugh Track filed Comedy, Action,
   Horror, the dev DB untouched); and the judgement calls a later session
   needs: membership is read by rank, never `position`; the switch is read
   per query on the server, so no route, wire type or browse feature knows
   it; the **Other row**, _All Genres_' total, the Then pills and the
   search's genre arm are untouched by design (log 81 Q4); a genre no
   title leads has no row and opens on the ordinary empty state; the known
   weakness stays: a title added by hand takes its chips' press order, the
   **Library sheet**'s Genres cell being the reorder (log 81 Q12). Its
   counts are this plan's at `4faeb351`.

10. **`docs:` step 63 is done.** The feature checklist's row reads ✅ Done;
    step 63 becomes one line and a link, as step 62 is (_63. ✅ **Lead
    genre only**: a household switch, \_First genre only_, under which a
    title sits under its first genre alone, every genre count following
    it, Movies and Series alike ([log 81](design-logs/81-lead-genre-only.md)).\_).
    The dev journal gains this round's entry: counts before and after,
    what each group changed, and the follow-ups below. The commit's body
    closes 763 and this plan's issue.

## Decision Document

- **Membership under the switch is the chain of one.** The lead clause is
  never spelled apart from the chain's term; a change to how rank is read
  is made once and reaches the chain, the Next genres and membership.
- **A per-query preference thunk is a required parameter.** Every browse
  factory takes its preference thunks without defaults, so a missing wire
  is a type error; a test that does not care spells `() => false`.
- **The two browses' clause builders take the same arguments in the same
  order**: the query, the ratings flag, the switch, then (series only)
  the narrowing.
- **Prepared statement pairs chosen by a flag are named for what they
  select**, with no suffix for the flag, and are keyed `on` and `off`.
- **Blank until it lands means the control, not the row.** A Display row
  draws its title and line at once; only its `Toggle` or `PillTabs` waits
  on the read. This is how every sibling reads, and what log 81 Q7 and the
  prototype's comment say.
- **The house's suite header** is `<log>, <Initiative>, Phase <n> (issue
#<n>): <what>`; a `describe` title is `<unit>: <what>`; no new em dash.
- **No route, wire type or client unit beyond `DisplaySection` changes.**
  The settings route, `saveLeadGenreOnly` and the provider already follow
  their siblings line for line.

## Testing Decisions

- A good test here states what a household sees or what a read answers
  (which titles a genre lists, which counts the pill reads, whether a
  switch is drawn), never which SQL string or which statement ran.
- Coverage is already thorough and real-SQLite: `genreChainSql.test.ts`
  proves both reads both ways, including a gap in the positions; six
  `leadGenreOnly` suites cover the movie browse, home and Genre page and
  the series browse, rows and Genre page, on, off and across a flip;
  `settings.test.ts` and `routes.settings.test.ts` the flag and its route;
  the provider, `saveLeadGenreOnly` and `DisplaySection` suites the client.
  Group 1 leans on them as its safety net and adds nothing.
- **One claim changes**, commit 5's: the row's pending case, rewritten
  after _Show video quality_'s (prior art: `DisplaySection: Show video
quality, the Toggle`, `is not drawn until the read lands`).
- Commits 6 and 7 change no claim; the test count is identical before and
  after them.
- Each group ends on the full suite and `tsc -b --force`; a lone failure in
  the enrichment, `loopbackGuard` or backdrop `.warm` suites under load is
  rerun once before it is believed.

## Out of Scope

- **The four identical boolean settings routes** (`ultrawide-margins`,
  `tmdb-ratings`, `quality-tags`, `lead-genre-only`) and their four
  `save*` twins. Folding them into one flag-route helper touches three
  other initiatives' code; this round keeps the new one identical to its
  siblings, which it is. A candidate `refactor:` issue of its own.
- **A genre reorder in the Movie form** (log 81 Q12): it needs a prototype.
- **A switch per tab**, and step 64's Playwright specs.
- **The `leadGenreOnly` suites' seeds**, alike across six files: each
  suite owns its seed, as the codebase's suites do, and `seedGenre` serves
  a different shape.
- **The Library sheet, Export and Sync**, which never learn of the switch.

## Further Notes

- Commit 5 is the only change a household could notice: before the
  settings read lands, the _First genre only_ title and line now appear
  with the other rows instead of popping in. Nothing else moves a pixel.
- The release checklist's new step is the next release's to run.
- If the flag-route helper is wanted, file it as its own `refactor:`
  issue after this round closes; this plan files nothing else.
