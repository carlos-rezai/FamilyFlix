# Feature Checklist

Every feature FamilyFlix has shipped or plans, in build order. The [README](../README.md) links here.

| Feature                                             | Status     |
| --------------------------------------------------- | ---------- |
| Nx + Vite + React workspace scaffold                | ✅ Done    |
| Claude Design handoff prototype                     | ✅ Done    |
| Library core (movie model, SQLite, repository)      | ✅ Done    |
| Browse grid — genre rows                            | ✅ Done    |
| Card carousel — prev/next arrows, 15-per-row cap    | ✅ Done    |
| Movie detail page (synopsis, director, cast)        | ✅ Done    |
| Search + filter (title, genre, rating)              | ✅ Done    |
| Genre page — every movie in one genre, uncapped     | ✅ Done    |
| Sort (recent, A–Z, year, rating, unwatched)         | ✅ Done    |
| Ratings — 5-star display + half-star picker         | ✅ Done    |
| Favorites — mark + dedicated row                    | ✅ Done    |
| Continue Watching row                               | ✅ Done    |
| Built-in video player (playback, subtitles)         | ✅ Done    |
| Watch tracking (watched / in-progress / resume)     | ✅ Done    |
| Add Movie — manual file picker                      | ✅ Done    |
| Edit a movie — amend metadata and files             | ✅ Done    |
| Delete a movie — from the ⋯ menu, with confirmation | ✅ Done    |
| Bulk import (Excel/CSV → library)                   | ✅ Done    |
| Import progress console (scan/import, live log)     | ✅ Done    |
| Export (library → CSV/Excel)                        | ✅ Done    |
| Settings hub (six groups, Library to About)         | ✅ Done    |
| Codec manager — view installed codecs               | ✅ Done    |
| Codec manager — add a playback component            | ✅ Done    |
| Subtitle preferences (preferred language)           | ✅ Done    |
| Storage (media folder location, space used)         | ✅ Done    |
| Snackbar system (info / success / warning / error)  | ✅ Done    |
| Back-to-top FAB                                     | ✅ Done    |
| Back navigation — one Back rule on every screen     | ✅ Done    |
| Motion & interaction states (hover / press / focus) | ✅ Done    |
| Series (TV) — tab, series page, seasons, episodes   | ✅ Done    |
| Enrichment — TMDB metadata & posters sync           | ✅ Done    |
| Network group — the TMDB key and the sync row       | ✅ Done    |
| Electron desktop shell                              | ✅ Done    |
| Desktop packaging (Windows installer)               | ✅ Done    |
| Software update (check / install)                   | ✅ Done    |
| Codecs page — the codec list on its own page        | ✅ Done    |
| Ultrawide margins — side gutters for wide screens   | ✅ Done    |
| Default poster — a fallback for titles without one  | ✅ Done    |
| Add a series — the Add form for shows too           | ✅ Done    |
| Library folders — several root folders at once      | ✅ Done    |
| Export options — where to, and what travels         | ✅ Done    |
| Single-title Sync — the ⋯ menu's fetch, one movie   | ✅ Done    |
| Backdrop veil — full-screen art, accent-veiled      | ✅ Done    |
| Open the media folder from Settings → Storage       | ✅ Done    |
| Export name — the export folder's name as a field   | ✅ Done    |
| Factory reset — erase everything, behind a dialog   | ✅ Done    |
| Title editing — number, edit and delete a series    | ✅ Done    |
| Season posters — TMDB art on each season card       | ✅ Done    |
| Import review — folders + sheet, adjustments listed | ✅ Done    |
| Link or copy — import without a second copy         | ✅ Done    |
| Review at scale + Season art — grouped review       | ✅ Done    |
| TMDB ratings — fetched stars until the family rates | ✅ Done    |
| Episode stills — a frame from the file, as fallback | ✅ Done    |
| Add and sync — add by files, TMDB fills the rest    | ✅ Done    |
| Audio tracks — English by default, switch in player | ✅ Done    |
| Manage library — every title, edit, clear, delete   | ✅ Done    |
| Add a show folder — a show by its folder, numbered  | ✅ Done    |
| Start on Series — open FamilyFlix on the Series tab | ✅ Done    |
| Subtitle picker — choose a track in the player      | ✅ Done    |
| Library audit: every Library flow, tested live      | ✅ Done    |
| Keep originals: a Delete never touches your files   | ✅ Done    |
| Loading states: the FF mark while an action runs    | ✅ Done    |
| Scan new folders: and sync only what a run added    | ✅ Done    |
| Intro animation: the FF mark opens FamilyFlix       | ✅ Done    |
| Linux build: FamilyFlix on SteamOS, as an AppImage  | ✅ Done    |
| Tidy into folders: each loose video its own folder  | ❌ Dropped |
| Folder layout: one shape to scan, sync and export   | ✅ Done    |
| Rebuild whole: every sheet field and series art     | ✅ Done    |
| Rebuild edges: hand-kept sheets, growing folders    | ✅ Done    |
| Export round trip: an Export gives it all back      | ✅ Done    |
| Welcome tune: a tune in sync with the intro         | ✅ Done    |
| Row view: genre rows or one grid, Movies and Series | ✅ Done    |
| Rescan a folder: a year and `Season 1` optional     | ✅ Done    |
| Show folder title: a pick reads its Folder key      | ✅ Done    |
| Missing videos: a held title whose file is gone     | ✅ Done    |
| Export paths: a nested Export imports back whole    | ✅ Done    |
| Silent waits: every press shows it is working       | ✅ Done    |
| Video quality: a 4K to SD tag on every poster       | ✅ Done    |
| Busy overlay: no loader moves what is around it     | ✅ Done    |
| Seamless art: the backdrop lands with the page      | ✅ Done    |
| Header fit: every filter pill and Settings in reach | ✅ Done    |
| Sheet in sight: `_meta/` on top, and said aloud     | ✅ Done    |
| Poster pick: a chosen season poster always lands    | ✅ Done    |
| Whole add: a title by hand, with all its art        | ✅ Done    |
| Instant posters: every card's art there on Back     | ✅ Done    |
| Reset round trip: link and import, all comes back   | ✅ Done    |
| Replaced art: a re-chosen poster reaches the folder | ✅ Done    |
| Second genre: Horror, then Comedy, on a Genre page  | ✅ Done    |
| Main genre only: a title under its first genre      | ⏳ Planned |
| End-to-end tests: Playwright over the real app      | ⏳ Planned |

Steps 1 to 9 are the first build order, ending with Software update, which
shipped as v0.2.0. From step 10 on, each step came out of using FamilyFlix
for real and went through a grill-me before it was built. Its design log
holds the decisions, its PRD and plan the scope, and `dev-journal.md` the
build and its walk. A step keeps a full description here only until it is
grilled; once it ships, it is one line and a link.

10. ✅ **Codecs page**: the codec list on its own Settings page ([log 26](design-logs/26-codecs-page.md)).
11. ✅ **Ultrawide margins**: side gutters for wide screens ([log 27](design-logs/27-ultrawide-margins.md)).
12. ✅ **Default poster**: a fallback for titles without one ([log 28](design-logs/28-default-poster.md)).
13. ✅ **Add a series**: the Add form for shows too ([log 29](design-logs/29-add-series.md)).
14. ✅ **Library folders**: several root folders at once ([log 30](design-logs/30-library-folders.md)).
15. ✅ **Export options**: where to, and what travels ([log 31](design-logs/31-export-options.md)).
16. ✅ **Single-title Sync**: the ⋯ menu's fetch, one movie ([log 33](design-logs/33-single-title-sync.md); the third chain, [log 32](design-logs/32-third-chain.md)).
17. ✅ **Backdrop veil**: full-screen art under an accent veil ([log 34](design-logs/34-backdrop-veil.md)).
18. ✅ **Open the media folder**: from Settings → Storage ([log 35](design-logs/35-open-media-folder.md)).
19. ✅ **Export name**: the export folder's name as a field ([log 36](design-logs/36-export-name.md)).
20. ✅ **Factory reset**: erase everything, behind a dialog ([log 37](design-logs/37-factory-reset.md)).
21. ✅ **Title editing**: number, edit and delete a series ([log 38](design-logs/38-title-editing.md)).
22. ✅ **Season posters**: TMDB art on each season card ([log 39](design-logs/39-season-posters.md)).
23. ✅ **Import review**: folders and sheet, adjustments listed ([log 40](design-logs/40-import-review.md)).
24. ✅ **Link or copy**: import without a second copy ([log 41](design-logs/41-link-or-copy.md)).
25. ✅ **Review at scale + Season art**: a grouped review ([log 42](design-logs/42-review-at-scale.md)).
26. ✅ **TMDB ratings**: fetched stars until the family rates ([log 43](design-logs/43-tmdb-ratings.md)).
27. ✅ **Episode stills**: a frame from the file, as fallback ([log 44](design-logs/44-episode-stills.md)).
28. ✅ **Add and sync**: add by files, TMDB fills the rest ([log 45](design-logs/45-add-and-sync.md)).
29. ✅ **Audio tracks**: English by default, switch in the player ([log 46](design-logs/46-audio-tracks.md)).
30. ✅ **Manage library**: every title, edit, clear, delete ([log 47](design-logs/47-manage-library.md)).
31. ✅ **Add a show folder**: a show by its folder, numbered ([log 48](design-logs/48-add-a-show-folder.md)).
32. ✅ **Start on Series**: open FamilyFlix on the Series tab ([log 49](design-logs/49-start-on-series.md)).
33. ✅ **Subtitle picker**: choose a track in the player ([log 50](design-logs/50-subtitle-picker.md)).
34. ✅ **Library audit**: every Library flow, tested live ([log 51](design-logs/51-library-audit.md)).
35. ✅ **Keep originals**: a Delete never touches your files ([log 52](design-logs/52-keep-originals.md)).
36. ✅ **Loading states**: the FF mark while an action runs ([log 53](design-logs/53-loading-states.md)).
37. ✅ **Scan new folders**: and sync only what a run added ([log 54](design-logs/54-scan-new-folders.md)).
38. ✅ **Intro animation**: the FF mark opens FamilyFlix ([log 55](design-logs/55-intro-animation.md)).
39. ✅ **Linux build**: FamilyFlix on SteamOS, as an AppImage ([log 56](design-logs/56-linux-build.md)).
40. ❌ **Tidy into folders**: dropped on 2026-11-06, after it was built and
    reverted whole (issues 524 to 530). Moving files inside a Library folder
    is not FamilyFlix's job; a separate tool does it, and a video loose at a
    Library folder's top level is still not read ([log 57](design-logs/57-tidy-into-folders.md)).
41. ✅ **Folder layout**: one shape to scan, sync and export ([log 58](design-logs/58-folder-layout.md)).
42. ✅ **Rebuild whole**: every sheet field and series art ([log 59](design-logs/59-rebuild-whole.md)).
43. ✅ **Rebuild edges**: hand-kept sheets, growing folders ([log 60](design-logs/60-rebuild-edges.md)).
44. ✅ **Export round trip**: an Export gives it all back ([log 61](design-logs/61-export-round-trip.md)).
45. ✅ **Welcome tune**: a tune in sync with the intro ([log 62](design-logs/62-welcome-tune.md)).
46. ✅ **Row view**: genre rows or one grid, Movies and Series ([log 63](design-logs/63-row-view.md)).
47. ✅ **Rescan a folder**: a year and `Season 1` optional ([log 64](design-logs/64-rescan-a-folder.md)).
48. ✅ **Show folder title**: a pick reads its Folder key ([log 65](design-logs/65-show-folder-title.md)).
49. ✅ **Missing videos**: a held title whose file is gone ([log 66](design-logs/66-missing-videos.md)).
50. ✅ **Export paths**: a nested Export imports back whole ([log 67](design-logs/67-export-paths.md), [log 68](design-logs/68-resolve-cells.md)).
51. ✅ **Silent waits**: every press shows it is working ([log 69](design-logs/69-silent-waits.md)).
52. ✅ **Video quality**: a 4K to SD tag on every poster ([log 70](design-logs/70-video-quality.md)).
53. ✅ **Busy overlay**: no loader moves what is around it ([log 71](design-logs/71-busy-overlay.md)).
54. ✅ **Seamless art**: the backdrop lands with the page ([log 72](design-logs/72-seamless-art.md)).
55. ✅ **Header fit**: every filter pill and Settings in reach ([log 73](design-logs/73-header-fit.md)).
56. ✅ **Sheet in sight**: `_meta/` heads the folder, and the sheet is said aloud ([log 74](design-logs/74-sheet-in-sight.md)).
57. ✅ **Poster pick**: a synced title's art always lands, and a refused season poster says so ([log 75](design-logs/75-poster-pick.md)).
58. ✅ **Whole add**: a title added by hand fills every place of the Folder layout, movie and series, with or without TMDB ([log 76](design-logs/76-whole-add.md)).
59. ✅ **Instant posters**: every Poster card in view paints with its poster, on the overview's first open and on Back ([log 77](design-logs/77-instant-posters.md)).
60. ✅ **Reset round trip**: after a Factory reset, linking the Library folders again and importing their sheets gives back the library as it was, art and In progress included ([log 78](design-logs/78-reset-round-trip.md)).
61. ✅ **Replaced art**: art chosen again in FamilyFlix replaces the file the Layout fill wrote in its Title folder, and a file the household placed or changed is never touched ([log 79](design-logs/79-replaced-art.md)).
62. ✅ **Second genre**: on a Genre page, a _Then_ pill keeps the titles whose genres begin with the page's Genre and the pick, and a second picks a third the same way ([log 80](design-logs/80-second-genre.md)).
63. ⏳ **Main genre only**: a household switch in Settings → Display under
    which a title belongs to its first genre alone. Asked for by the
    household after Genre pick (issue 758) and Genre with (issue 760).
    - **Today, and the default:** a title is in every genre it carries. A
      film filed Comedy, Action, Horror is on the Horror page and in the
      Horror row; `Horror with` then narrows by **Genre order**.
    - **With the switch on:** the same film is only under Comedy: on the
      Comedy page and in the Comedy row, and under `Comedy with: Action`
      and `Comedy with: Action · and: Horror`. Never under Action or
      Horror. In effect, the **Genre chain** rule (log 80) applies before
      any pick: membership is the **Lead genre**.
    - **Off by default:** the maintainer turns it on for the household.
      The maintainer has doubts about the idea and adds it anyway, as an
      option; today's behaviour stays the default.
    - **Likely reach:** everywhere "in a genre" is decided, or the counts
      disagree with what opens: the home's Genre rows (Movies and Series:
      each title in one row only), the Genre pill's counts, View all's
      count, the Genre page and its **Genre count label**, and the
      **Next genres** counts. Unchanged: the Other row, the search's genre
      arm (a search still matches any genre), the Then pills' rule.
    - **Known weakness:** it trusts the **Genre order**. TMDB's order and a
      sheet's column order are good; a title added by hand takes the order
      its chips were pressed in, so it can land under an unexpected genre.
    - **To grill:** the setting's name and copy (_Main genre only_?) and
      its place in Display; one switch for Movies and Series or one each;
      where the flag is read (the server asking the settings per query, as
      the **TMDB ratings** preference does, or the client passing it); what
      every count and the **Genre list** show under it; whether the Movie
      form should let the maintainer reorder genres; the prototype
      amendment; and the slices.
64. ⏳ **End-to-end tests**: Playwright drives the built Electron app
    (`_electron.launch`) the way the family uses it, beside the Vitest
    suites, which stop at the server and the components.
    - **Shape:** each spec gets its own `userData` and a temp copy of the
      fixture Library folders, so nothing touches `D:\Movies` or the
      installed app; TMDB is a local fake, never the network.
    - **First specs:** step 60's round trip through the real UI (link the
      folders, Sync, settle a Decision, Factory reset, import the sheets,
      the art is back), then smokes: browse, open a title, play.
    - **Playwright MCP:** registered in `.mcp.json` so Claude can drive
      the running app over CDP (`electron:dev` with a remote debugging
      port) to explore a flow and write its spec. It runs from
      `node_modules/.bin`, never `npx`.
    - **Running:** `npm run e2e`, outside the commit gate, since it builds
      and launches the app.
    - **To grill:** how the fake TMDB is injected (an env var on the
      server's base URL?), whether specs run against `electron:start` or
      the packaged build, Linux AppImage coverage, and CI.
