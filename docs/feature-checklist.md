# Feature Checklist

Every feature FamilyFlix has shipped or plans, in build order. The [README](../README.md) links here.

| Feature                                              | Status     |
| ---------------------------------------------------- | ---------- |
| Nx + Vite + React workspace scaffold                 | ✅ Done    |
| Claude Design handoff prototype                      | ✅ Done    |
| Library core (movie model, SQLite, repository)       | ✅ Done    |
| Browse grid — genre rows                             | ✅ Done    |
| Card carousel — prev/next arrows, 15-per-row cap     | ✅ Done    |
| Movie detail page (synopsis, director, cast)         | ✅ Done    |
| Search + filter (title, genre, rating)               | ✅ Done    |
| Genre page — every movie in one genre, uncapped      | ✅ Done    |
| Sort (recent, A–Z, year, rating, unwatched)          | ✅ Done    |
| Ratings — 5-star display + half-star picker          | ✅ Done    |
| Favorites — mark + dedicated row                     | ✅ Done    |
| Continue Watching row                                | ✅ Done    |
| Built-in video player (playback, subtitles)          | ✅ Done    |
| Watch tracking (watched / in-progress / resume)      | ✅ Done    |
| Add Movie — manual file picker                       | ✅ Done    |
| Edit a movie — amend metadata and files              | ✅ Done    |
| Delete a movie — from the ⋯ menu, with confirmation  | ✅ Done    |
| Bulk import (Excel/CSV → library)                    | ✅ Done    |
| Import progress console (scan/import, live log)      | ✅ Done    |
| Export (library → CSV/Excel)                         | ✅ Done    |
| Settings hub (six groups, Library to About)          | ✅ Done    |
| Codec manager — view installed codecs                | ✅ Done    |
| Codec manager — add a playback component             | ✅ Done    |
| Subtitle preferences (preferred language)            | ✅ Done    |
| Storage (media folder location, space used)          | ✅ Done    |
| Snackbar system (info / success / warning / error)   | ✅ Done    |
| Back-to-top FAB                                      | ✅ Done    |
| Back navigation — one Back rule on every screen      | ✅ Done    |
| Motion & interaction states (hover / press / focus)  | ✅ Done    |
| Series (TV) — tab, series page, seasons, episodes    | ✅ Done    |
| Enrichment — TMDB metadata & posters sync            | ✅ Done    |
| Network group — the TMDB key and the sync row        | ✅ Done    |
| Electron desktop shell                               | ✅ Done    |
| Desktop packaging (Windows installer)                | ✅ Done    |
| Software update (check / install)                    | ✅ Done    |
| Codecs page — the codec list on its own page         | ✅ Done    |
| Ultrawide margins — side gutters for wide screens    | ✅ Done    |
| Default poster — a fallback for titles without one   | ✅ Done    |
| Add a series — the Add form for shows too            | ✅ Done    |
| Library folders — several root folders at once       | ✅ Done    |
| Export options — where to, and what travels          | ✅ Done    |
| Single-title Sync — the ⋯ menu's fetch, one movie    | ✅ Done    |
| Backdrop veil — full-screen art, accent-veiled       | ✅ Done    |
| Open the media folder from Settings → Storage        | ✅ Done    |
| Export name — the export folder's name as a field    | ✅ Done    |
| Factory reset — erase everything, behind a dialog    | ✅ Done    |
| Title editing — number, edit and delete a series     | ✅ Done    |
| Season posters — TMDB art on each season card        | ✅ Done    |
| Import review — folders + sheet, adjustments listed  | ✅ Done    |
| Link or copy — import without a second copy          | ✅ Done    |
| Review at scale + Season art — grouped review        | ✅ Done    |
| TMDB ratings — fetched stars until the family rates  | ✅ Done    |
| Episode stills — a frame from the file, as fallback  | ✅ Done    |
| Add and sync — add by files, TMDB fills the rest     | ✅ Done    |
| Audio tracks — English by default, switch in player  | ✅ Done    |
| Manage library — every title, edit, clear, delete    | ✅ Done    |
| Add a show folder — a show by its folder, numbered   | ✅ Done    |
| Start on Series — open FamilyFlix on the Series tab  | ✅ Done    |
| Subtitle picker — choose a track in the player       | ✅ Done    |
| Library audit: every Library flow, tested live       | ✅ Done    |
| Keep originals: a Delete never touches your files    | ✅ Done    |
| Loading states: the FF mark while an action runs     | ✅ Done    |
| Scan new folders: and sync only what a run added     | ✅ Done    |
| Intro animation: the FF mark opens FamilyFlix        | ✅ Done    |
| Linux build: FamilyFlix on SteamOS, as an AppImage   | ✅ Done    |
| Tidy into folders: each loose video its own folder   | ❌ Dropped |
| Folder layout: one shape to scan, sync and export    | ✅ Done    |
| Rebuild whole: every sheet field and series art      | ✅ Done    |
| Rebuild edges: hand-kept sheets, growing folders     | ✅ Done    |
| Export round trip: an Export gives it all back       | ✅ Done    |
| Welcome tune: a tune in sync with the intro          | ✅ Done    |
| Row view: genre rows or one grid, Movies and Series  | ✅ Done    |
| Rescan a folder: a year and `Season 1` optional      | ✅ Done    |
| Show folder title: a pick reads its Folder key       | ✅ Done    |
| Missing videos: a held title whose file is gone      | ✅ Done    |
| Export paths: a nested Export imports back whole     | ✅ Done    |
| Silent waits: every press shows it is working        | ✅ Done    |
| Video quality: a 4K to SD tag on every poster        | ✅ Done    |
| Busy overlay: no loader moves what is around it      | ✅ Done    |
| Seamless art: the backdrop lands with the page       | ✅ Done    |
| Header fit: every filter pill and Settings in reach  | ✅ Done    |
| Sheet in sight: `_meta/` on top, and said aloud      | ✅ Done    |
| Poster pick: a chosen season poster always lands     | ✅ Done    |
| Whole add: a title by hand, with all its art         | ✅ Done    |
| Instant posters: every card's art there on Back      | ✅ Done    |
| Reset round trip: link and import, all comes back    | ✅ Done    |
| Replaced art: a re-chosen poster reaches the folder  | ✅ Done    |
| Second genre: Horror, then Comedy, on a Genre page   | ✅ Done    |
| Lead genre only: a title under its first genre       | ✅ Done    |
| Precise ratings: stars filled to the exact score     | ✅ Done    |
| Rating bands: one star each, half stars on a switch  | ✅ Done    |
| End-to-end tests: Playwright over the real app       | ✅ Done    |
| Library tree: every folder as a tree, searchable     | ✅ Done    |
| Episode skip: next and previous in the player        | ✅ Done    |
| Continue edit: take titles out of Continue Watching  | ✅ Done    |
| Watched edit: clearer marks, episodes and movies     | ✅ Done    |
| Playlists: line up movies and series, and loop them  | ✅ Done    |
| Drive handover: one drive, synced here, opened there | ✅ Done    |
| Player list: any episode or title while playing      | ✅ Done    |
| Moving backdrop: a short clip behind a title's page  | ✅ Done    |
| Motion: smoother hovers, screens and moving backdrop | ✅ Done    |
| Library sync: link a folder, press one button        | ⏳ Planned |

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
63. ✅ **Lead genre only**: a household switch, _First genre only_, under which a title sits under its first genre alone, every genre count following it, Movies and Series alike ([log 81](design-logs/81-lead-genre-only.md)).
64. ✅ **Precise ratings**: every star strip, cards, pages and the _Your rating_ picker, fills star by star to the exact Shown rating, TMDB's score unrounded, and prints it out of ten (`5.4`, `7.0 / 10`, `7.4 / 10 TMDB`); the Rating filter asks for `8.5+` down to `5.0+` in half points and _Highest rated_ sorts on that same unrounded score, Movies and Series alike ([log 82](design-logs/82-precise-ratings.md)).
65. ✅ **Rating bands**: the Rating filter picks a band, not a floor, Movies and Series alike: _All ratings_, then one whole star at a time (`5`, `4+` … `0+`, `3+` showing 3.0 to 3.9 stars), or under a Display switch, _Half-star rating filter_, half a star at a time (`5`, `4.5` … `0`, `2.5` showing 2.5 to 2.9 stars). The pill draws its star, then the band's label (`3+`, `2.5`, `All ratings`); a saved link from the old floors (`?rating=7.5`) opens on _All ratings_. The switch also prints each Poster card's rating as a percent (`87%`, a household 3½ `70%`, else `8.7`), the `TMDB` tag after either, while the picker and the meta line stay out of ten. Every drawn star, strips, picker, pill and the Enrichment note, is one SVG `StarIcon` filled to the share you see, a 3½ exactly half the fourth star ([log 83](design-logs/83-rating-bands.md)).
66. ✅ **End-to-end tests**: `npm run e2e` drives the built app in the `start` shape through Playwright, each spec in its own **Spec sandbox** (its own `userData`, database, media and slot), with TMDB answered by a loopback **Fake TMDB server** that `FAMILYFLIX_TMDB_ORIGIN` can point at, and only ever at this machine. `browseAndPlay` links, scans and plays Die Hard; `resetRoundTrip` takes step 60's round trip through the window, Sync and Decision included. It runs before every release, and under `electron:dev` the Playwright MCP drives the window to explore a flow before its spec is written ([log 84](design-logs/84-end-to-end-tests.md)).
67. ✅ **Library tree**: Settings → Manage library draws the whole library as it lies on disk, one read: each Library folder (then _Added in FamilyFlix_) opening onto its Title folders, 25 at a time with _Show 50 more_, and each Title folder onto its video and poster, a series through its Season folders, every file read from the library, never the disk. Over it a search on the title, an _All_ / _Movies_ / _Series_ pill, a Genre filter and the _No details_ and _Can't be reached_ chips, the counts reading _12 of 530 titles_; one Tab stop and the arrow keys walk it, and Back finds it as left, filters, open rows and picks included. A ⋯ per title edits, syncs, clears or deletes it; _Select_ ticks titles and whole folders for a Bulk bar that clears, deletes or syncs them at once. The same tree peeks, read-only, on Library folders, a title's press opening its page, and picks the titles for a Sync (_Pick titles_) and an Export (_Choose titles…_). At 10,000 titles over 20 folders it opens, filters and ticks a 500-title folder without a stall ([log 85](design-logs/85-library-tree.md)).
68. ✅ **Episode skip**: the player gets _Previous episode_ and _Next episode_ controls while an Episode plays, so changing episode no longer means leaving the player. The pair sits after _Forward 10s_, with `p` and `n` as its keys, and walks the show in series order across seasons, disabled at its first and last episode; fullscreen, the audio and the subtitles carry over, the episode left keeps its place, and only one past 95% counts as watched ([log 86](design-logs/86-episode-skip.md)).
69. ✅ **Continue edit**: an _Edit_ button on the Continue Watching row, Movies and Series alike, removes the titles nobody wants to continue, with _Undo_ for 7 seconds, so a title no longer has to be finished to leave the row; its progress is kept, and it comes back the next time it is watched ([log 87](design-logs/87-continue-edit.md), [handoff](handoff/handoff-continue-edit/README.md)).
70. ✅ **Watched edit**: a rework of how episodes and movies are marked as watched, so a mark is quick to read, to make and to take back: a round button that shows an episode's progress, a ⋯ on each episode that also marks everything up to it or starts it over, a _Watched_ menu that marks or resets a season or a show, and _Undo_ for 7 seconds, on a half-watched movie too. The Season page changes a little with it: _Other seasons_, under the episodes, shows each season's poster card in place of a name pill ([log 88](design-logs/88-watched-edit.md), [handoff](handoff/handoff-watched-edit/README.md)).
71. ✅ **Playlists**: named playlists of movies, whole series and single seasons, played top to bottom, with a _Loop_ switch that starts the list again after its last title. They get their own _Playlists_ tab beside Movies and Series, with its own search and a card per playlist, and a page each: _Play_, or _Resume · 3 of 9_, over the titles, which move, leave and open their own pages. Titles go in from a _Playlists_ button on the Movie, Series and Season pages, or from _Add titles_, one at a time or by whole folders. The player's previous and next and its _Up next_ card follow the playlist, films included, and a Continue Watching card on both tabs picks up where the evening stopped. A title taken out and a playlist deleted have _Undo_ for 7 seconds; no title or file is ever deleted with one, and a Factory reset erases them all ([log 89](design-logs/89-playlists.md), [handoff](handoff/handoff-playlists/README.md)).
72. ✅ **Drive handover**: a drive of movies and series, Synced on the maintainer's PC, is plugged into a PC with no internet and gives back every title, detail and picture, with nothing false to settle in review and no double. A drive that comes back under another letter is found again by itself, or by adding its folder again, playlists and resume positions kept, and neither PC overwrites what the other wrote in the drive's sheet ([log 90](design-logs/90-drive-handover.md)).
73. ✅ **Player list**: a button in the player, beside _Fullscreen_, opens a list of what can be played from there, so changing title takes neither leaving the player nor pressing next again and again. _Episodes_ lists the show season by season, in the order _Previous_ and _Next_ walk; _Playlist_ lists a playlist's movies and episodes in playing order. The one playing is marked and in view, and the one chosen plays in its place, as _Previous_ and _Next_ do: fullscreen, the audio and the subtitles carry over, and it resumes where it was left. A movie played by itself has no list ([log 91](design-logs/91-player-list.md)).
74. ✅ **Moving backdrop**: a Settings switch, off by default, that plays a 10-second, silent clip behind a movie's or series' detail page in place of the still backdrop. FamilyFlix cuts each clip once, in the background and behind any film being played, from the movie's own video or the show's first episode, and keeps it in its own media folder, about 1 MB each, so it needs no internet and never touches the original. The still shows first, and stays wherever there is no clip or the PC asks for reduced motion ([log 92](design-logs/92-moving-backdrop.md)).
75. ✅ **Motion**: one polished feel for everything that moves. A card grows and its art zooms under the pointer or the keyboard's focus instead of lifting and flickering, answered on its title too, and stands still in an edit mode; the rows of episodes and playlists change their shadow and edge alone. Every dialog, menu and message arrives and leaves on one shared set of timings, and can be pressed through the moment it closes; every screen but the player fades in. The Moving backdrop fades in slowly, plays its clip twice, then settles back to its still, and pauses while the window is hidden or the top of the page is scrolled away. Nothing travels, and nothing is held, when the PC asks for reduced motion ([log 93](design-logs/93-motion.md), [handoff](handoff/handoff-motion/README.md)).
76. 🚧 **Library sync**: one way to fill the library. Every video is linked where it lies, so adding a title is putting it in a linked folder and pressing _Sync library_, which finds what is new, changed or missing, fetches the new titles' details, and lists what needs attention in one review. The sync goes on while the screen is left, says when it is done, and its review is still there the next day. Settings → Library shrinks to the folders, that button, _Manage library_, _Import from spreadsheet_ and _Back up library_; the copying import, the Add a title form, the Library folders page and the two scans go. Every screen moves onto one page column, with one shared set of margins and paddings, held by a lint rule ([log 94](design-logs/94-library-sync.md), [handoff](handoff/handoff-library-sync/README.md)).
