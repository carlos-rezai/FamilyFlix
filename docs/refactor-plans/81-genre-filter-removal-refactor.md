# Refactor plan: Genre pick, the home's leftover Genre filter taken out whole

> Source initiative: `genre-pick`, issue 758, its decision 8.
> Shipped by `20e96ca5`: a genre picked in the **Browse home**'s Genre pill
> opens its **Genre page** instead of writing `?genre=`.
> No design log: 758 was decided in a grill-me held without one.
> Filed as issue #759 (the follow-up 758 named), this plan posted on it.
> Decided with the maintainer: take the **Genre filter** out whole.

## Problem Statement

Since 758 nothing writes a home **Genre filter**: the Genre pill's genre
rows navigate to the **Genre page**, and its **View rows** choose the **Row
view**. Yet the whole filter is still read, end to end:

- `LibraryQuery.genre`, parsed from the URL by `parseLibraryQuery` and
  written back to the wire by `toLibraryQueryParams`;
- `useLibraryQuery`'s `setGenre`, whose only caller is the View row
  clearing a `?genre=` nothing writes any more;
- the pill's value and checked row (`GenreSelection`'s `genre` arm read off
  the URL, `genreLabel`, `genreOptions`' `selected`);
- the empty states of `MovieGrid`, `MovieRows`, `SeriesGrid` and
  `SeriesRows`, which treat a genre like a minimum rating;
- the server's `libraryQueryOr400` reading `?genre=` for `/api/home`,
  `/api/movies`, `/api/series` and `/api/series/rows`;
- the domain's "only that genre's row, no **Other row**" rule in
  `getHome` and `getSeriesRows`, and the genre clause `getMovieGrid` and
  `getSeriesHome` pass through;
- the prototype's comments ("Not drawn under a genre filter"), the
  COMPONENT-SPEC rows for `MovieRows` and `SeriesRows`, and the glossary's
  **Genre filter**.

That is a feature nobody can reach any more, kept alive by its own tests.

## Solution

Take it out whole. A `?genre=` left in an old home URL or bookmark is read
past, the way a held `?quality=` already is: the home shows the
plain view the household chose. The Genre page is untouched: it reads its
own **Genre query**, with the genre in the path, and shares nothing with
`LibraryQuery.genre`. The repository's own `MovieQuery.genre`, which builds
each **Genre row** and the Genre page, stays.

## Commits

Top down, each one green under `npm test` and `tsc -b --force`.

1. **The pill reads the Row view alone.** `genreOptions` and `genreLabel`
   take the tab's **Row view** in place of a `GenreSelection`, so no genre
   row is ever checked and the pill's value is always a View row's words.
   `GenreSelection` stays as what a pressed row hands back (a genre to open,
   or a view to save). `LibraryFilters` stops reading `query.genre` and the
   View row stops calling `setGenre('')`. Tests: `genreOptions`' selection
   cases rewritten over a Row view; `LibraryFilters` gains a held-genre
   case (a `?genre=Horror` URL draws _All Genres_ checked, no Horror row
   checked).

2. **`useLibraryQuery` loses `setGenre`.** Nothing calls it after commit 1.
   Its test cases for the genre setter go.

3. **The client reads past `?genre=`.** `parseLibraryQuery` no longer reads
   it and `toLibraryQueryParams` no longer writes it; the four empty states
   test the minimum rating alone. A `parseLibraryQuery.heldGenre` case
   beside `heldQuality` proves `?genre=Horror` parses to the plain query;
   the cases asserting a genre round trip go, and the empty-state cases that
   used a genre use a rating.

4. **The server reads past `?genre=`.** `libraryQueryOr400` stops reading
   it, and its comment says so beside the held `?quality=`. The `/home`
   route comment loses its `?genre=` paragraph. A `routes.heldGenre` suite
   beside `routes.heldQuality` proves `/api/home?genre=Horror` and
   `/api/series/rows?genre=Horror` answer the plain home, Other row
   included; the route cases asserting one-row narrowing go.

5. **The domain loses the rule, and `LibraryQuery` its field.**
   `LibraryQuery.genre` is removed from the shared type. `getHome`'s
   `listRows` builds every populated genre's row and `listOther` no longer
   checks a genre; `getSeriesRows` alike. The series repository's per-row
   genre, today smuggled through `LibraryQuery`, becomes an explicit
   argument of its `WHERE` builder, as the **Genre chain** already is. The
   home and series-rows cases for the filter rule go; `browse.test`'s
   `MovieQuery.genre` cases stay.

6. **The documents.** The prototype (`FamilyFlix.dc.html`,
   `page.LibraryPage.dc.html`) and COMPONENT-SPEC drop "under a genre
   filter" from the Other row and Other series row; the glossary retires
   **Genre filter** in a section for 759, updates **Library query** (search,
   rating and sort), **Other row** and **Other series row**, and the
   `## Genre pick` row pointing at 759 is answered by it. Then close 759.

## Decision Document

- **Removed whole, not kept as an old-URL reader.** A held `?genre=` is
  read past on both sides of the wire, the held `?quality=` precedent.
- **No redirect** of an old `?genre=X` home URL to the Genre page: that
  would be new behaviour, not a refactor.
- **`GenreSelection` keeps both arms**: it is what a pressed row hands
  `select`. Only what the pill _shows_ stops carrying a genre.
- **`MovieQuery.genre` stays**: it is the repository's per-row and Genre
  page filter, not the home's.
- **The series `WHERE` builder takes its row genre as an argument** rather
  than a widened local query type, matching how it already takes the chain.
- **The empty-state copy stays** ("Try a different genre or rating."): the
  prototype draws no such state, and a different genre is still a sensible
  thing to try. Only its condition changes.
- **The handoff bundles under `docs/handoff/handoff-*/` are left as
  shipped**: they are snapshots of what each round handed over; only the
  prototype and COMPONENT-SPEC are amended.

## Testing Decisions

- Tests assert behaviour at each boundary: the URL parser's output, the
  route's payload, the domain's rows, the pill's drawn value and checked
  row. No test reaches into a private helper.
- New held-genre cases follow the `heldQuality` suites
  (`parseLibraryQuery.heldQuality`, `routes.heldQuality`,
  `LibraryFilters.heldQuality`): an old parameter in the URL narrows
  nothing.
- Cases that exist only to prove the filter worked are deleted with it,
  never left asserting the old behaviour.

## Out of Scope

- Any change to the Genre page, its **Genre query** or the **Then pills**.
- Redirecting old home URLs, or stripping a stale `?genre=` from the
  address bar.
- The empty-state copy.
- `GET /api/genres` and `/api/series/genres`: the pill still lists them.
