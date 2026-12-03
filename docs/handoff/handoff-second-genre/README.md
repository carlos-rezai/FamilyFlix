# Second genre: handoff

Step 62, design log `docs/design-logs/80-second-genre.md`. This README is the
spec for the **Second genre** until phase 1 amends `page.GenrePage.dc.html`,
the model in `FamilyFlix.dc.html` and `COMPONENT-SPEC.md` to it; after that
the prototype rules, as everywhere. Nothing here is newly drawn: the Genre
header gains up to two `mol.FilterDropdown`s, and the grid's empty state
gains one wording.

## The Genre header

Left to right:

| Part      | Value                                                                     |
| --------- | ------------------------------------------------------------------------- |
| Start     | Back, the Genre name over its count line (unchanged)                      |
| End       | `mol.SearchBar` (250px), _Then_, _Then_, Sort (`mol.FilterDropdown` each) |
| Not drawn | either _Then_ pill while it has nothing to offer (below)                  |

Each _Then_ pill has the caption `Then`, a 220px menu as Sort's, and the
value of its checked row: a genre, or `Any`.

| Pill          | Drawn when                                                         |
| ------------- | ------------------------------------------------------------------ |
| First _Then_  | some title in the page's Genre has a second genre                  |
| Second _Then_ | a second is picked, and some title in that chain has a third genre |

A pill is not drawn until its read lands. A failed read draws none, unless
its genre is already in the URL; then it is drawn with `Any` alone. The
_Other movies_ and _Other series_ pages draw no _Then_ pill.

## The Then dropdown

| Row                                             | Count                          | Checked when      |
| ----------------------------------------------- | ------------------------------ | ----------------- |
| `Any`                                           | the titles in the chain so far | nothing picked    |
| each genre next, busiest first, A to Z on a tie | the titles it comes next in    | that genre picked |

| Choosing | Does                                                                   |
| -------- | ---------------------------------------------------------------------- |
| `Any`    | takes the pick off; on the first pill, the second pill's pick goes too |
| a genre  | keeps only the titles whose genres begin with the chain and this genre |

The counts ignore the search; they follow the tab and the chain. The grid,
the count line (`{shown} of {all} titles`, `all` unchanged) and Sort
behave as with a search. No snackbar.

## The empty grid

When a pick leaves nothing (a stale link, or a search on top):

| Case        | Title        | Body                                                                       |
| ----------- | ------------ | -------------------------------------------------------------------------- |
| with search | `No matches` | `Nothing in Horror, then Comedy matches “{search}”.`                       |
| without     | `No matches` | `No movies are filed as Horror, then Comedy.` (`series` on the Series tab) |

The two existing states, _Nothing here_ and a search that missed with no
pick, are unchanged.
