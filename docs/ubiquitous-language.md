# Ubiquitous Language

## Library entities

| Term                   | Definition                                                                                                                                                                                                                                                         | Aliases to avoid                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| **Movie**              | A single film in the library — the canonical domain entity, one row in `movies`, one poster card.                                                                                                                                                                  | _film_ (informal synonym OK)       |
| **Genre**              | A shared, queryable category a **Movie** belongs to; a real entity (junction table), used to browse.                                                                                                                                                               | category, tag                      |
| **Subtitle**           | A subtitle **file asset** owned by a **Movie** — a path + human language label + track order.                                                                                                                                                                      | caption, sub track                 |
| **Synopsis**           | The **Movie**'s long-form plot summary (`synopsis`), shown clamped-and-expandable on the **Movie detail page**.                                                                                                                                                    | description, plot, overview, blurb |
| **Cast**               | The display-only ordered list of actor names on a **Movie** (JSON, never queried).                                                                                                                                                                                 | actors list, credits               |
| **Director**           | The single display-only director name on a **Movie**.                                                                                                                                                                                                              | —                                  |
| **Poster** (updated)   | The portrait cover image for a **Movie**, living in its **Movie folder** — a file the maintainer picks in the **Movie form**, or the one **Bulk import** found in the **Source folder** (`poster.*`, `folder.*`, `cover.*`, else the first image).                 | cover, thumbnail                   |
| **Backdrop** (updated) | The wide image behind the **Movie detail page**'s title block; filled only by **Bulk import** from a `fanart.*` / `backdrop.*` image in the **Source folder** — the **Movie form** has no slot for one, so a hand-added **Movie** draws the **Gradient fallback**. | banner, hero, background           |

## Rating & watch state

| Term                      | Definition                                                                                                                                                                                                                                                                                                                                                                                           | Aliases to avoid                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Rating** (updated)      | Household 0–10 half-star score (10 = 5 stars), set or cleared any time from a **Rating picker** — on the **Movie detail page** or in the **Movie form** — or read from the spreadsheet's rating column by **Bulk import**. A stored `0` can only arrive from a sheet; a picker sets 1–10 or clears to **Unrated**. Always wins the **Shown rating**; TMDB never writes it (log 43).                  | review, score, vote                   |
| **Unrated** (updated)     | A **Movie** with no **Rating** (`NULL`) — distinct from a literal 0-star rating. Renders as five **empty, clickable** stars labelled `Not rated` on the **Movie detail page**, and as five empty stars with **no numeric value** on a **Poster card** — unless **TMDB ratings** is on and a **TMDB score** is held, when the **Shown rating** is the **TMDB rating** (log 43).                       | zero stars, unscored, 0 stars         |
| **Status**                | A **Movie**'s **derived** watch state: `unwatched` \| `in-progress` \| `watched` (never stored).                                                                                                                                                                                                                                                                                                     | state, watch status                   |
| **Watched** (updated)     | Explicit boolean flag meaning the maintainer marked a **Movie** finished; setting it via `markWatched` also clears the **Resume position** and stamps **Last watched at**.                                                                                                                                                                                                                           | seen, completed                       |
| **Resume position**       | Seconds into a **Movie**'s video where playback last stopped (`resume_position_seconds`).                                                                                                                                                                                                                                                                                                            | progress, playback time               |
| **In-progress**           | Derived **Status** when `resume_position_seconds > 0` and not **Watched**.                                                                                                                                                                                                                                                                                                                           | partially watched                     |
| **Last watched at** (new) | ISO stamp of when a **Movie** was last watched (`last_watched_at`), `null` until it has been. Written only by `setResumePosition` and `markWatched`, and by an _Undo_ (`restoreWatchState`), which puts the earlier stamp back; never by `markUnwatched`, never by `updateMovie`, so it records watching and nothing else. It is the **Continue Watching row**'s order and is rendered by no screen. | updated at, watched date, last played |
| **Favorite** (updated)    | Per-movie household boolean (`is_favorite`), togglable from any **Poster card**'s heart on either browse screen and from the **Movie detail page**, and surfaced as the **Favorites row**. One **Movie**'s **Favorite** is one value however many cards show it. **Spelled in full everywhere in code** — no `Fav` abbreviation at any rung, including props, styled components and constants.       | liked, starred, bookmark, fav         |

## Rating input (new)

Vocabulary for the control that _writes_ a **Rating**. Star **display** is
`StarRating` and has no vocabulary of its own — these three name the interactive
half only, which lives in exactly one component.

| Term                        | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Aliases to avoid                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Rating picker** (new)     | The interactive five-star control that sets or clears a **Movie**'s **Rating** — on the **Movie detail page**'s **Meta line**, and later in `MovieForm`. `RatingPicker` in code; takes and emits a 0–100 percent, `null` for **Unrated**, with a `size` prop (default 30; the **Meta line** passes 20). It can set 1–10 units or clear to **Unrated**, but **never a literal `0`** — its smallest click is half a star. Since log 43 it takes a `placeholder` — the **TMDB rating**, drawn as **TMDB-marked stars** while unrated, on the **Meta line** only; a click on it adopts that rating, never clears. | star input, rate widget, star picker |
| **Half-star segment** (new) | One of a **Rating picker**'s ten clickable regions (the left or right half of a star); the smallest **Rating** it can set is one segment, and clicking the segment that already holds the current value clears back to **Unrated**.                                                                                                                                                                                                                                                                                                                                                                           | star half, hit area, tick            |
| **Rating preview** (new)    | The fill a **Rating picker** shows while a **Half-star segment** is hovered or focused — never committed, and discarded when the pointer or focus leaves the strip.                                                                                                                                                                                                                                                                                                                                                                                                                                           | hover state, temp rating, draft      |

## Storage & sourcing

| Term                              | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Aliases to avoid                    |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **TMDB** (updated)                | The Movie Database — the **one outside source the app consults**, and only through **Enrichment** (log 23): a **TMDB key** in Settings, a **Sync**, `tmdb_id` on every **Movie** and **Series** it settles. Still not consulted by **Bulk import** (`13-bulk-import.md` Q18).                                                                                                                                                                                                                                                                                                                                                | the API, metadata service           |
| **Library root** (retired)        | Retired by log 30 in favour of **Library folder**: there is no single top folder any more. `settings.library-root` was carried into `library_folders` by migration 7 and dropped; `walkLibraryRoot` became `walkLibraryFolder` in the refactor (issue 274). Import setup's field keeps its drawn caption, _Movies root folder_.                                                                                                                                                                                                                                                                                              | root, media folder, source folder   |
| **Managed media directory** (new) | The app-owned root (`FAMILYFLIX_MEDIA_PATH`, in OS user-data when packaged) holding every file the app can deliver — videos, **Subtitles**, **Posters**, **Backdrops**. Adding a **Movie** copies its files into here, and the app owns that copy: the source folder stops being the source of truth. Replaces **Managed image cache**.                                                                                                                                                                                                                                                                                      | media store, media folder, cache    |
| **Stored path** (updated)         | A **Movie**'s path to one of its files, always **relative to the Managed media directory** and never absolute. `mediaFilePath` resolves one to an open file, refusing anything that leaves the root — including via a symlink — which is what makes it a boundary rather than a convention. Every path is one but a **Linked video**'s, which is relative to its **Library folder** (log 41).                                                                                                                                                                                                                                | file path, absolute path, full path |
| **Movie folder** (updated)        | One **Movie**'s own directory under the **Managed media directory**, named from its title and year (`the-lantern-keeper-2019`), suffixed on collision. It is the first segment of every one of that **Movie**'s **Stored paths**, and it is never renamed when the title is edited. A **Delete** removes it by that name — `removeMovieFolder` — whether or not the video is still in it, so a film whose file was taken away by hand does not strand its poster and subtitles. Recorded as `media_folder` (migration 11) and found by it alone; reserved for a linked title too, holding everything but its video (log 41). | slug dir, media dir, bucket         |
| **Library storage**               | The repository object from `createSqliteStorage(dbPath)` — the single seam over SQLite.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | repo, DAO, service                  |
| **Edition**                       | A specific physical release/cut of a **Movie** (4K, Director's Cut). **Roadmap only** — not modeled in v1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | version, copy, variant              |
| **Review step** (updated)         | The third **Import phase**: the screen listing every **Problem** the **Current run** raised, each with **Resolve** and **Skip**, over the two stat tiles. Confident matches are already in the library by the time it shows — it reviews the flagged rows, not the run (`13-bulk-import.md` Q16). Log 40: a `differs` row is settled by its _Yours / Spreadsheet_ face, an `ambiguous` one by its **Folder picker**, a `no-row` one by _Import as_; the rest keep **Resolve** and **Skip**.                                                                                                                                  | confirmation, preview               |
| **Reference in place** (retired)  | ~~Storing a path to a video where it already lives.~~ **Retired** — `01-library-core.md` Q17 chose it over CLAUDE.md's **Managed copy**, and `11-add-movie.md` Q3 reverses that: every read route the app shipped since resolves a **Stored path** under the **Managed media directory**, and a browser file picker cannot supply a path at all.                                                                                                                                                                                                                                                                             | —                                   |

## Browse & display (frontend)

| Term                                | Definition                                                                                                                                                                                                                                                                                                                                                                                                              | Aliases to avoid                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Browse home** (updated)           | The `/` route (`LibraryPage`) — the parent-facing home screen listing the **Continue Watching row**, then the **Favorites row**, then the **Genre rows**.                                                                                                                                                                                                                                                               | home page, browse grid, dashboard     |
| **Genre row**                       | A titled horizontal row showing up to 15 **Poster cards** for one **Genre**, with a "View all {count}" link.                                                                                                                                                                                                                                                                                                            | shelf, carousel row, genre shelf      |
| **Continue Watching row** (updated) | The **Browse home**'s top row: up to 15 **Continue cards** for **In-progress** **Movies**, **most-recently-watched first**; hidden entirely when there are none. It is the one **Home section** that pins its own **List sort** (`last-watched`) and ignores the header's **Sort order**, while still narrowing with every filter of the **Library query**.                                                             | resume row, keep watching, up next    |
| **Favorites row** (updated)         | The **Browse home**’s shelf of **Favorite** movies — up to 15 **Poster cards** under a 22px heading with an accent heart, between the **Continue Watching row** and the **Genre rows**; hidden entirely when there are none. No **View all**. The Series tab draws its own, of **Favorite** series, between its Continue Watching row and _All series_ (log 22 Q9, amended); the two never mix. `FavoritesRow` in code. | liked row, my list, watchlist         |
| **Home section** (new)              | One named part of a **Home payload** — `continueWatching`, `favorites`, or `rows`. Each is one composition over `browse.listMovies` (a flag plus the shared 15-cap) on top of the same **Library query**, which is what stops the top of the screen disagreeing with the rest of it.                                                                                                                                    | feed section, block, panel            |
| **Card carousel**                   | The horizontal scroller (prev/next arrows) inside a row, holding **Poster cards** or **Continue cards** per its **Carousel variant**.                                                                                                                                                                                                                                                                                   | slider, scroller                      |
| **Carousel variant**                | Which card shape a **Card carousel** holds — `poster` or `continue`; also sets the tile width and arrow height.                                                                                                                                                                                                                                                                                                         | mode, type, kind                      |
| **Poster card** (updated)           | The library's primary title tile: **Poster** (or the **Default poster**), title, **Rating** stars, watch state, favorite heart.                                                                                                                                                                                                                                                                                         | tile, thumbnail, cell                 |
| **Continue card** (updated)         | The wide 16:10 resume tile: the title's **Poster** cropped `center 25%` (an **Episode continue card**'s is its **Series**' **Poster**), else the **Default poster**, then title, **Resume label**, progress track, play badge. No **Favorite** heart. (**Retracted**: it used to have no image slot, log 03 Q6.)                                                                                                        | resume tile, continue tile, hero card |
| **Resume label**                    | The human string on a **Continue card** — `Resume · 1:13 of 1:55`, or `Resume · 1:13` when runtime is unknown.                                                                                                                                                                                                                                                                                                          | timestamp, progress text              |
| **View all** (updated)              | The **Genre row** header link to that **Genre**'s **Genre page** (`/genre/:name`); its count is the **Genre total**, not the 15 shown, and it hands over the **Carried sort**.                                                                                                                                                                                                                                          | see all, more, expand                 |
| **Home payload** (updated)          | The single `GET /api/home` response — three **Home sections**: `{ continueWatching: Movie[], favorites: Movie[], rows: HomeRow[] }` — all built for one **Library query**.                                                                                                                                                                                                                                              | feed, home data                       |
| **Gradient fallback** (updated)     | A deterministic per-title color gradient (hashed from the **Movie** or **Series** id by `gradientFromId`), painted by the `Artwork` primitive under every image. On a poster surface it is the ground of the **Default poster**; on its own it is the no-art face of a **Backdrop**, a **Season card** and an episode thumbnail. A url that fails to load shows it through.                                             | placeholder art, gradient stops       |
| **Poster URL** (updated)            | The browser-loadable URL (`/api/images/…`) that resolves a **Poster path** through the image route. Built by `imageUrl` in `utils/`, the one place the route is spelled; `null` in, `null` out.                                                                                                                                                                                                                         | image src, poster link                |
| **Card view model**                 | `PosterCardMovie` — the small display shape a **Movie** is mapped to for a **Poster card** (rating→percent, progress→percent).                                                                                                                                                                                                                                                                                          | card DTO, card props                  |
| **Continue view model** (updated)   | `ContinueCardMovie` — the display shape for a **Continue card**: id, title, **Poster URL** (`posterUrl`, `null` for the **Default poster**), gradient stops, **Resume label**, progress percent.                                                                                                                                                                                                                        | continue DTO, resume model            |
| **Nominal sliver**                  | The small fixed **Progress** bar length shown when a **Movie** is **In-progress** but `runtimeMinutes` is unknown.                                                                                                                                                                                                                                                                                                      | placeholder progress                  |

## The Movie detail page

| Term                       | Definition                                                                                                                                                                                                           | Aliases to avoid                     |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Movie detail page**      | The `/movie/:id` route (`MoviePage`) — one **Movie** in full: **Backdrop**, **Poster**, **Meta line**, **Synopsis**, **Credits row**, actions.                                                                       | movie page, detail view, title page  |
| **Detail view model**      | `MovieDetailModel` — the display shape a **Movie** is mapped to for the **Movie detail page**, built by `detailView()`.                                                                                              | detail DTO, page model               |
| **Meta line**              | The inline row under the title assembling the **Meta segments** that exist, separated by `·`.                                                                                                                        | info row, metadata line, subtitle    |
| **Meta segment** (updated) | One item on the **Meta line** — year, **Runtime label**, or the **Rating picker**; an absent one is omitted **with its separator**. The rating segment is the one that is **never** absent, because it is a control. | meta field, detail bit               |
| **Runtime label**          | The human runtime string — `2h 8m`, or `42m` / `2h` when an hour or minute component is zero.                                                                                                                        | duration, length, running time       |
| **Play label**             | The primary button's text — `Play`, or `Resume · 52:00` for an **In-progress** **Movie**, built from the **Resume position**.                                                                                        | play text, CTA label                 |
| **Credits row**            | The **Director** + **Cast** block below the **Synopsis**; a missing one shows `—`, and the row is omitted only when both are absent.                                                                                 | credits block, cast section          |
| **Edit menu** (updated)    | The ⋯ overflow menu on the **Movie detail page**: Edit details, and the **Danger row** that opens the **Delete dialog**. It owns whether that dialog is open, because it owns the row.                               | overflow menu, kebab menu, more menu |
| **Load state**             | Which of `loading` \| `ready` \| `not-found` \| `error` a screen is in; **not-found** and **error** are distinct and offer different actions.                                                                        | status, fetch state                  |
| **Placeholder route**      | A registered route rendering a documented stub, so links have honest destinations before the real screen exists.                                                                                                     | stub page, dummy route, TODO page    |

## Shared UI units

Vocabulary for the units several screens draw from. These name our components,
not anything the prototype adds — `docs/handoff/` gives the visual surface, and
these give the shared code behind it a single agreed name.

| Term                         | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Aliases to avoid                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| **Load message**             | The centred title + body + optional action block a screen shows instead of its content — an empty library, a failed load, a **Movie** that is gone. Named for the **Load state** three of its four uses are in.                                                                                                                                                                                                                                                                                                                                                                | empty state, error state, notice                     |
| **Skeleton**                 | One pulsing placeholder block held while content loads. Each screen arranges its own; only the surface and the pulse are shared.                                                                                                                                                                                                                                                                                                                                                                                                                                               | shimmer, ghost, loader, spinner                      |
| **Menu**                     | A popup panel opened by a caller-supplied trigger, closing on Escape, an outside press, or an activated item — returning focus to the trigger every time. That Escape does nothing else: in a **Modal** the menu shuts alone. The **Edit menu** and every **Filter dropdown** are ones.                                                                                                                                                                                                                                                                                        | dropdown, popover, context menu                      |
| **Danger row** (new)         | A `MenuItem` with `danger` set — the danger colour for its ink and a tint of it on hover, as `page.MoviePage` draws `🗑 Delete movie`. A statement about the row's consequence, not a mode: it closes the **Menu** and reports like any other. The only one in the app.                                                                                                                                                                                                                                                                                                        | destructive item, red row, delete option             |
| **Modal** (updated)          | The scrimmed, centred card every dialog in the app is drawn on — `components/Modal`: a header (icon tile, title, subtitle, ✕) over a body slot, rendered through a portal above the whole route. It owns the whole of getting rid of itself — Escape, the scrim, the ✕, focus in on open and back out on close, Tab held inside — the way **Menu** owns dismissal. The **Delete dialog** is one; the **Export dialog** is the second, and its done face is the one **Bare modal**. Since log 53 it can be **Locked**: Escape and the scrim ask nothing and the ✕ is not drawn. | dialog, overlay, popup, lightbox, sheet              |
| **Bare modal** (new)         | A **Modal** with `bare`: no header, no ✕, no body padding — the card is whatever the caller draws, and `title` becomes its accessible name instead of a heading. Escape and the scrim still close it. Exactly one exists: the **Export ready** face.                                                                                                                                                                                                                                                                                                                           | headerless modal, plain card, toast                  |
| **Header slot** (updated)    | One of a layout's optional places for a screen's own controls — `MainLayout`'s `headerStart` / `headerEnd`, and `GenreLayout`'s `heading` / `headerEnd`. Every screen's chrome is a layout; only what fills the slots is a feature.                                                                                                                                                                                                                                                                                                                                            | header prop, toolbar, actions                        |
| **Row section** (new)        | The chrome every shelf on the **Browse home** shares — a labelled `<section>`, a serif heading at a caller-chosen size, an optional leading icon, an optional trailing action, and the slot a **Card carousel** drops into. `RowSection` in code, and deliberately domain-blind: the **Favorites row** owns its heart’s accent color, not this.                                                                                                                                                                                                                                | row shell, shelf, section header                     |
| **Chrome** (new)             | The furniture every full-screen route sits in — the page filling the viewport once, the fixed header strip, the one scrolling body. Shared as styles both layouts extend (`layouts/chrome.styles.ts`), never as one layout extending another.                                                                                                                                                                                                                                                                                                                                  | shell, frame, wrapper, container                     |
| **Chrome icon button** (new) | The face every icon button over the film wears — transparent, white ink, a faint white wash on hover. One `styled(IconButton)` in `PlayerControls.styles`, shared by the transport buttons and the volume slider's speaker. Not a widening of the `IconButton` primitive, whose refusal of an over-artwork variant stands: the app's other translucent call sites differ from each other by accident, and these two do not differ at all.                                                                                                                                      | ghost button, overlay button, transparent IconButton |

## The browse load

Vocabulary for the machinery both browse screens run on. These name one hook
apiece, and the policies those hooks hold — policies that were previously stated
twice, in two screens, with nothing holding them together.

| Term                              | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Aliases to avoid                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| **Browse load** (new)             | One browse screen's request for a **Settled query**, with its **Load state**, its payload and its retry. `useBrowseLoad` in code, in `src/hooks/` since log 89, when the playlists wanted it too.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | fetch hook, data hook, query hook       |
| **Skeleton latch** (new)          | The rule a **Browse load** holds: once a screen is loaded, a refetch keeps what is painted and only a load with nothing behind it falls back to the **Skeleton**. Flashing the grid every time the typing settles would be unreadable. Stated in exactly one place.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | loading flicker, stale-while-revalidate |
| **Optimistic save** (updated)     | The bargain an edit keeps with the server: show the new value at once, take the route's echo over what was assumed, put back what the edit cost if the save is refused. Written twice, for two shapes. `useOptimisticSave` reverts by negating a flag and addresses a **Movie** by id inside a list — the two browse screens' **Favorite** hearts, reaching every **Home section** the **Movie** has a card in. `useOptimisticEdit`, in `hooks/`, is told what to put back rather than deriving it, and edits the one record a page is holding — all three of the **Movie detail page**'s writes, the watched tick, its own heart and the **Rating picker**; the **Series page**'s heart; and the **Season page**'s episode box and season mark. A **Rating** is why the second one exists: eleven values plus an absence, where `!value` can express none of it. | optimistic update, local write, cache   |
| **Single-signal write** (updated) | A route that moves exactly one field and echoes it back: **Favorite**'s, **Watched**'s and the **Rating picker**'s on a **Movie**, and since `15-settings-hub` Q14 the **Preferred subtitle language** on the household's **Settings** — one skeleton: look the row up, refuse before writing, dispatch to a dedicated mutator, echo `{ value }`. `writeSignal` in code for the movie ones, local to the route layer. What a valid body is stays per-route.                                                                                                                                                                                                                                                                                                                                                                                                       | flag route, toggle endpoint, patch      |
| **Wire echo** (new)               | What a **Single-signal write** answers with, and the value an **Optimistic save** reconciles against — the route saying what it actually stored, which beats what the screen assumed. `postValue` at `src/api/` holds the contract for all three saves; each caller says what counts as a usable echo, because for a **Rating** a `null` echo is a cleared **Rating** and for a flag it is nonsense. Only a _missing_ `value` key falls back to what was sent.                                                                                                                                                                                                                                                                                                                                                                                                    | response value, ack, confirmation       |
| **Load key** (new)                | The string that says which **Browse load** a request is — the **Settled query** for the **Browse home**, that plus the **Genre** for a **Genre page**. Change it and the screen reloads; leave it and no amount of re-rendering asks again.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | cache key, dependency, query id         |

## Search, filter & sort

| Term                      | Definition                                                                                                                                                                                                                                                                                                                | Aliases to avoid                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **Library query**         | The **Search text** + **Genre filter** + **Minimum rating** + **Sort order** that together decide what the **Browse home** shows; lives in the URL, never in a component. `LibraryQuery` in code.                                                                                                                         | home query, filters, criteria, params, search |
| **Search text** (updated) | The free-text fragment of a **Library query** _or_ a **Genre query**, matched against a **Movie**'s title, **Synopsis**, or **Genre** names (`?q=`). Each route carries its own — the **Browse home**'s and a **Genre page**'s never share one.                                                                           | query, keyword, term, search string           |
| **Genre filter**          | The **Library query**'s restriction to a single **Genre**; `All Genres` is its unset state, not a value.                                                                                                                                                                                                                  | category filter, genre selection              |
| **Minimum rating**        | The **Library query**'s floor on **Rating** — 8 / 6 / 4 units, shown as `4+ stars` / `3+ stars` / `2+ stars`; **Unrated** **Movies** never pass one. Since log 43 it is a floor on the **Shown rating**.                                                                                                                  | rating filter, stars, score filter            |
| **Sort order** (updated)  | Which of `recently-added` \| `a-z` \| `year` \| `highest-rated` \| `unwatched-first` a **Library query** orders by. Part of the query, but not a filter. The five live once, as `MOVIE_SORTS` — the vocabulary the wire and the **Filter dropdown** share, not everything the repository can order by. See **List sort**. | ordering, sort by, sorting                    |
| **List sort** (new)       | What `listMovies` can order by — `ListSort`, one member wider than a **Sort order**, adding `last-watched`. Repository-only: no control names it, `parseLibraryQuery` cannot read it, and the route validates against `MOVIE_SORTS`, so it can never arrive from a URL.                                                   | internal sort, order by, sort key             |
| **Settled query**         | The **Library query** as recorded in the URL — what every reader acts on, after the **Search bar**'s 250ms debounce has stopped moving.                                                                                                                                                                                   | current filters, applied query                |
| **Search bar** (updated)  | A screen header's text control — the **Browse home**'s (`headerStart`, 460px) and the **Genre header**'s (250px, "Search in {genre}"). Always the only holder of un-**settled** input, via **Settled text**.                                                                                                              | search box, search field, omnibox             |
| **Filter dropdown**       | One pill-triggered **Menu** presenting the **Filter options** for one part of a **Library query**. The **Browse home** header has three: Genre, rating, Sort.                                                                                                                                                             | select, picker, combo box, dropdown           |
| **Filter option**         | One row of a **Filter dropdown** — label, optional count, and whether it is the current selection.                                                                                                                                                                                                                        | menu item, choice, entry                      |
| **Genre list**            | The **unfiltered** `{ total, genres }` payload from `GET /api/genres` backing the Genre **Filter dropdown**'s counts; fetched once, never per query.                                                                                                                                                                      | genre counts, facets, genre payload           |
| **No results**            | The **Load message** shown when a **Library query** matches nothing — a different situation from an empty library, with different copy.                                                                                                                                                                                   | empty state, no matches, zero state           |

## The Genre page (new)

The second browse screen: one **Genre** in full, behind every **Genre row**'s
**View all**. It has its own chrome and its own query, so its vocabulary is
deliberately parallel to the **Browse home**'s rather than shared with it.

| Term                        | Definition                                                                                                                                                                                                                        | Aliases to avoid                          |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Genre page** (new)        | The `/genre/:name` route (`GenrePage`) — every **Movie** in one **Genre** as a **Library grid**, under a **Genre header**.                                                                                                        | view-all page, category page, genre view  |
| **Genre header** (new)      | The **Genre page**'s own chrome: Back, the **Genre** name over its **Genre count label**, a **Search bar**, and the Sort **Filter dropdown**. Shares nothing with `MainLayout`.                                                   | toolbar, page header, subheader           |
| **Library grid** (new)      | The flat, responsive grid of **Poster cards** that fills the **Genre page** — the whole set, never capped. `LibraryGrid` in code.                                                                                                 | browse grid, gallery, list, results grid  |
| **Genre query** (new)       | The **Search text** + **Sort order** deciding what one **Genre page** shows; lives in that route's URL (`?q=&sort=`). `GenreQuery` in code. Carries no **Genre filter** — the **Genre** is the route — and no **Minimum rating**. | library query, filters, genre filter      |
| **Genre payload** (new)     | The single `{ genre, total, movies }` response from `GET /api/genre/:name` — the **Genre total** and the narrowed list in one request.                                                                                            | genre data, movies payload, results       |
| **Genre total** (new)       | A **Genre**'s **unfiltered** **Movie** count, from `listGenres()` — the same number a **Genre row**'s **View all** promised, unchanged by the **Genre query**.                                                                    | count, result count, matches              |
| **Genre count label** (new) | The **Genre header**'s line under the name — `214 titles`, or `12 of 214 titles` while a **Search text** narrows the grid, or `1 title`.                                                                                          | subtitle, count line, results text        |
| **Carried sort** (new)      | The **Sort order** a **View all** hands from the **Browse home** to the **Genre page** through the link (`/genre/Action?sort=a-z`), omitted at the default.                                                                       | inherited sort, global sort, shared state |
| **Settled text** (new)      | The debounced text behavior shared by every **Search bar**: the field follows each keystroke, the URL is written 250ms after the typing stops. `useSettledText` in code.                                                          | debounce, throttle, input state           |

## Playback delivery (new)

How a **Movie**'s video reaches the element. Backend vocabulary — `server/src/playback/`.

| Term                             | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Aliases to avoid                      |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Playback path** (new)          | Which of three routes a **Movie**'s video takes to the player — **Direct play**, **Remux** or **Transcode** — decided per request by the pure `choosePlaybackPath` from an **ffprobe** read.                                                                                                                                                                                                                                                                                                                                                                                                               | streaming mode, delivery, strategy    |
| **Direct play** (new)            | The **Playback path** that sends the file untouched (`sendFile` + HTTP Range) because Chromium already reads its container and codecs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | passthrough, native, raw              |
| **Remux** (new)                  | The **Playback path** where only the container is unreadable, so the **Playback component** rewraps the untouched streams into fragmented MP4 (`-c copy`).                                                                                                                                                                                                                                                                                                                                                                                                                                                 | repackage, convert, wrap              |
| **Transcode** (new)              | The **Playback path** where a codec is unreadable, so the **Playback component** re-encodes to H.264/AAC.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | convert, re-encode, compress          |
| **Stream offset** (new)          | The `?t=` seconds a **Remux** or **Transcode** stream is started at (`ffmpeg -ss`) — zero on a fresh open, the seek target after a scrub. Meaningless on **Direct play**, which seeks by byte range.                                                                                                                                                                                                                                                                                                                                                                                                       | seek param, start time, position      |
| **Absolute position** (new)      | Seconds into the **Movie itself** — what the **Scrubber**, the **Resume position** and every **Cue** time mean. On a stream path it is **Stream offset** + **Element time**.                                                                                                                                                                                                                                                                                                                                                                                                                               | currentTime, time, position           |
| **Element time** (new)           | `video.currentTime` — seconds into _what the element was handed_, which equals **Absolute position** only on **Direct play**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | currentTime, playhead, position       |
| **Playback component** (updated) | The resolved FFmpeg pair that makes **Remux** and **Transcode** possible — the **Uploaded component** in the **Component slot**, then `FAMILYFLIX_FFMPEG_PATH`, then `PATH`, then **absent** (`16-component-upload` Q3). This is what the prototype's "codec pack" actually is. It is the app's **one pack**: every **Installed** row of the **Codec report** comes and goes with it, which is why no codec row has a size or a remove of its own (`15-settings-hub` Q7) and the **Component row** does. Replaced while the app runs by the **Playback component upload**.                                 | codec pack, codec, plugin, ffmpeg     |
| **Format support** (updated)     | What the app can do with a given container/codec: **native** (Chromium reads it), **via component** (the **Playback component** decodes it), or **unsupported**. Probed, never hand-listed. Reported by `capabilities(component)` — behind the component seam since `15-settings-hub` Q4, so the report describes the component the player actually uses — and drawn by the **Codec report**.                                                                                                                                                                                                              | codec status, compatibility, support  |
| **Playback read** (updated)      | `GET /api/movies/:id/playback` → `{ path, durationSeconds, audioTracks }`, fetched once when the **Player** opens; since log 46 it offers each **Audio track** with its own **Playback path**, `path` being the plain URL's (index 0's). The one place the **Scrubber**'s duration and the **Playback path** come from — the probe's answer, not the **Movie** record's `runtimeMinutes`.                                                                                                                                                                                                                  | metadata call, info, manifest         |
| **Unknown movie** (new)          | The one answer for an id no **Movie** has: `404 { error: "Unknown movie: <id>" }`, never Express's HTML page. Held in one place per side of the router — `movieOr404` for the reads, `writeSignal` for the writes — because the client tells "this film is gone" from "the request went wrong" by reading that body, and it is what makes the detail page's `not-found` state and the **Player**'s missing-file notice reachable.                                                                                                                                                                          | 404, not found, missing movie         |
| **No video file** (new)          | The one answer for a **Movie** whose row is there and whose file is not: `404 { error: "No video file for movie: <id>" }`. A stored path that escaped the managed media directory gets deliberately the same answer as a file that is simply absent — what is or is not on this disk is not something the API reports back. `noVideoFile` in the router, sent by both the resolver and `sendFile`'s failure callback.                                                                                                                                                                                      | missing file, 404, broken path        |
| **Failed conversion** (new)      | A **Remux** or **Transcode** that was begun and produced no bytes at all — a hardware encoder the build lists but the machine cannot run, a file FFmpeg gives up on, a **Playback component** deleted between the probe and the spawn. The stream route holds its headers until the first byte precisely so this can still be answered: `500 { error: "Could not start playback for movie: <id>" }`, which the element fails its load on and the `could-not-start` **Player notice** draws. Distinct from **cannot-play**, which is known _before_ any bytes and says the format cannot be decoded at all. | broken transcode, ffmpeg error, crash |

## The player screen (new)

| Term                         | Definition                                                                                                                                                                                               | Aliases to avoid                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| **Player** (new)             | The `/movie/:id/play` route — one self-contained screen owning its own **Chrome**, outside `MainLayout`, as the **Movie detail page** already is.                                                        | video page, watch screen, viewer |
| **Chrome** (new)             | The **Player**'s two overlaid bars — back pill + title above, **Scrubber** + transport below — which fade in and out together as one thing.                                                              | controls, overlay, HUD, toolbar  |
| **Idle** (new)               | The **Player** state 3s after the last mouse movement during playback: **Chrome** fades out and the cursor is hidden. Any movement ends it.                                                              | timeout, inactive, hidden, afk   |
| **Scrubber** (new)           | The **Player**'s seek bar — track, accent fill, knob — clickable _and_ draggable; it takes duration from the **Playback read**, never from the element, which is what makes seeking a stream work.       | progress bar, timeline, seek bar |
| **Cue** (new)                | One timed subtitle line — `{ start, end, text }` in **Absolute position** seconds — the single normalized shape every subtitle format is parsed into.                                                    | caption, line, subtitle, vtt cue |
| **Cue list** (new)           | The full ordered array of **Cues** for one **Subtitle**, fetched once when subtitles are switched on and held in memory for the session.                                                                 | track, vtt, captions file        |
| **Subtitle track** (updated) | The one **Subtitle** currently rendering: picked by hand off the **Subtitle picker**, else `preferredSubtitle`'s answer from the **Subtitle choice**, the preferred language, then track order (log 50). | selected sub, language, sub file |
| **Subtitle overlay** (new)   | The styled box near the foot of the **Player** drawing the **Cue** that covers the **Absolute position**. Ours, not `::cue`.                                                                             | captions, CC box, subtitle bar   |
| **Player notice** (new)      | The message drawn in the big-play circle's geometry instead of the play glyph: **buffering** while a stream spins up, or **unavailable** (`missing-file` / `cannot-play` / `could-not-start`).           | error, spinner, loader, toast    |

## Watch reporting (new)

| Term                       | Definition                                                                                                                                                                                                                                                                             | Aliases to avoid                |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **Watch reporter** (new)   | The one thing in the app that decides when a **Watch tick** happens — `useWatchReporter`. It is handed what is true of the film (position, playing, ended, duration) and hands nothing back but a way to report a settled seek; no component ever writes a **Resume position** itself. | tracker, saver, sync, autosave  |
| **Watch tick** (new)       | One write of the **Absolute position** through `POST /api/movies/:id/resume` — every 10s of playback, plus on pause, on seek-settle and on exit.                                                                                                                                       | ping, heartbeat, autosave, sync |
| **Tick threshold** (new)   | The ≥5s of movement below which a **Watch tick** is skipped, so a paused or nudged **Player** writes nothing and cannot reshuffle the **Continue Watching row**.                                                                                                                       | debounce, throttle, interval    |
| **Finish threshold** (new) | `ended`, or ≥95% of duration on exit — where a **Movie** becomes **Watched** without anyone marking it, so credits do not leave a film **In-progress** forever.                                                                                                                        | completion, end credits, done   |

## The Movie form (new)

The vocabulary of adding and editing a **Movie** by hand. It is the maintainer's
screen, not the family's — the only place in the app where a **Movie** is
written whole rather than one signal at a time.

| Term                             | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Aliases to avoid                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **Maintainer** (new)             | The one person who fills the library — the author of this project, as distinct from the **Family** who only browse and watch. Every **Maintainer surface** (the **Movie form**, Settings, bulk import) is reached through the gear; nothing on the **Browse home** leads to one.                                                                                                                                                                                                                                                                                                                                    | admin, owner, user, editor                 |
| **Maintainer surface** (updated) | The sheet every column screen is drawn on — `MaintainerLayout`: a scroll container on the deeper background and one centred column at the **Page measure**. The **Season page** left it for the series' **Detail backdrop**. It stops at the column; the header is the screen's **Page header**. Not a "sheet": that word means a spreadsheet.                                                                                                                                                                                                                                                                      | sheet, maintainer page, admin layout       |
| **Movie form** (updated)         | The single screen at `/edit` that writes a title whole — `MovieForm`, serving an **Add context** of either **Form kind** (a **Movie**, or since `29-add-series` a **Series** with its **Episodes**), the **Edit context** and the **Import context**, the last two for a **Movie** only. It and **Bulk import** are the only whole-record writers; everything else is a **Single-signal write**. The name stays although it now adds series too (log 29 Q29). Since log 48 its add draws the **Import mode**, Link by default, in the shell.                                                                        | add screen, editor, movie editor, wizard   |
| **Form context** (updated)       | Which job a **Movie form** is doing: **add** (blank, "Add a movie" or "Add a series" / "Add to library", ends on its kind's **Fresh home**), **edit** (pre-filled from `?movie=<id>`, "Edit details" / "Save changes", ends back on the **Movie detail page**) or **import** (`?problem=`). One screen, one URL — there is no `/edit`. Orthogonal to the **Form kind**, which only the add has.                                                                                                                                                                                                                     | mode, state, add/edit flag                 |
| **File slot** (updated)          | One of a **Movie form**'s file positions — video, **Poster**, or one **Subtitle**; on the series kind, the **Poster** and each **Episode file row**'s video and **Subtitles**. A slot is empty, holds a **Stored file**, or holds a **Picked file**; those three states are the whole of what a save has to reason about.                                                                                                                                                                                                                                                                                           | field, upload, attachment                  |
| **Stored file** (new)            | A **File slot** already living in the **Movie folder**, carried by its **Stored path**. On save it travels as that path and no bytes move — which is what makes editing a title cost nothing.                                                                                                                                                                                                                                                                                                                                                                                                                       | existing file, old file, saved file        |
| **Picked file** (new)            | A **File slot** chosen this session from a **Library folder** through a native file picker — a browser `File`, so **a name and bytes but never a path**. On save its bytes are copied into the **Movie folder** and it becomes a **Stored file**.                                                                                                                                                                                                                                                                                                                                                                   | selected file, upload, local file, chosen  |
| **File picker**                  | The atom that opens a file dialog — `FilePicker`: a dashed "＋ …" box that is the `<label>` of a hidden `<input type="file">`, reporting the **Picked file** and clearing itself after every pick so the same file can be chosen twice. The empty state of a **File field**, and the ＋ under the **Subtitle rows**; it never learns what the file is for.                                                                                                                                                                                                                                                          | file input, dropzone, uploader, choose box |
| **File field** (new)             | The molecule drawing one **File slot** — `FileField`: a name beside a **File picker** when empty, a monospace filename row with a ✕ (`RemoveButton`) when filled. The picker owns the hidden input; the field puts a name beside it and draws the row that replaces it. It never learns what a **Movie** is.                                                                                                                                                                                                                                                                                                        | file input, picker, dropzone, uploader     |
| **Subtitle row** (new)           | The molecule for one **Subtitle** **File slot** — `SubtitleRow`: filename, a language choice from the **Language pool**, and a remove (`RemoveButton`). It is drawn in the same row a filled **File field** is (`components/fileRow.styles.ts`), because a track _is_ a filled slot with a language on it. Its dropdown is a `Menu` wearing the prototype's own smaller face, so only one is ever open.                                                                                                                                                                                                             | sub row, track row, caption row            |
| **Genre pool** (new)             | The 12 **Genre** names migration #1 seeds, in the prototype's order — the whole vocabulary a **Movie form** offers as chips, **including genres no Movie is tagged with yet**. Distinct from the **Genre list**, which is populated genres with counts and exists to draw a **Filter dropdown**.                                                                                                                                                                                                                                                                                                                    | genres, genre list, categories, all genres |
| **Language pool** (updated)      | The seven human languages a **Subtitle row** offers and the **Preferred subtitle language** and, since log 46, the **Preferred audio language** are chosen from (English, Spanish, French, German, Portuguese, Italian, Dutch) — `LANGUAGE_POOL` (renamed from `SUBTITLE_LANGUAGES` by log 46 Q18) in `src/types/settings.ts`, read by the form, `detectSubtitleLanguage` and the Settings hub alike since `15-settings-hub` Q12. A display vocabulary, not an entity: a **Subtitle**'s language is stored as the chosen text, and the pool is not a constraint on it. `English` is its default.                    | locales, languages, i18n, lang codes       |
| **Save gate** (updated)          | The condition a **Movie form**'s Save is `disabled` until — **a video, for either kind**, plus a title the first pick fills from the filename when it is empty. A **Movie**: a filled video **File slot**. A **Series**: at least one **Episode file row**, each with a season and an episode number (0 counts: a pilot, a special), no two alike and none the joined series holds — a refused row draws why, its field's border and one `danger` line under it. Never the **Poster**. The movie's half stays a gate rather than a message; the routes refuse a body with no video too (`Body must carry a video`). | validation, form errors, required fields   |
| **Managed copy** (updated)       | The storage model that replaced **Reference in place**: on save, a **Picked file**'s bytes are copied into the **Movie folder** under the **Managed media directory**, and the app owns its copy from then on. It is not a preference — a browser file picker yields a name and bytes and never a path, so referencing a file where it lies is not a thing this form _can_ do. Duplication and copy time are the accepted cost. Since log 41 it is **Copy**, one of two **Import modes**; the **Movie form** always copies.                                                                                         | import, upload, ingest, file copy          |
| **Derived runtime** (new)        | `runtimeMinutes`, read off the film after the **Managed copy** rather than typed — the probe's duration when there is a **Playback component** to ask, the container's own `moov`/`mvhd` when there is not, `null` when neither can say, rounded to the nearest minute. The **Movie form** has no runtime field, and this is why. Distinct from the **Playback read**'s `durationSeconds`, which answers a **Player** and is re-read every time one opens.                                                                                                                                                          | duration, length, running time             |
| **Superseded file** (updated)    | The **Stored file** a **File slot** held before an edit replaced it. It is unlinked after the row commits — one file at a time, matched by **Stored path** rather than by folder. An emptied slot or a detached **Subtitle** authorises no deletion: those are record changes, and the bytes stay. Was the only deletion of media in the app until **Delete** shipped; now one of two, both under **Best-effort cleanup**.                                                                                                                                                                                          | old file, orphan, stale file, leftover     |

## Deleting a Movie (new)

The **Maintainer**'s other write on the **Movie detail page** — the one that is
not an edit. It is reached from the **Edit menu** alone, confirmed in a dialog,
and removes the record first and the bytes second.

| Term                          | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Aliases to avoid                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Delete** (new)              | Removing a **Movie** from the library: its row (and by cascade its **Genre** tags and **Subtitles**), then its **Movie folder** under the **Managed media directory**. `DELETE /api/movies/:id` → `204`. Never touches a **Library folder**. The whole action, from the **Danger row** to the bytes; say **Remove** for taking a **File slot** off the **Movie form**.                                                                                                                                                                                                                                      | remove, erase, drop, purge, trash, uninstall |
| **Delete dialog** (updated)   | The **Modal** that confirms a **Delete**, for Manage library, the movie page and the series page (`DeleteTitleBody` under each): the title's name in the heading, _This can’t be undone._, **What goes** beside **What stays**, then _Delete movie_ / _Delete series_ (`danger`) and _Cancel_. Opens with focus on the card and nothing pre-chosen. From the confirm press it is **Locked**, its button **Busy**; once **Shown** it turns into the **Dialog loader**, _Deleting “Coco”_ (log 53). A failure returns it to its idle face, live, with _Couldn’t delete “Coco”. Try again._ above the buttons. | confirm box, are-you-sure, prompt, alert     |
| **Gone is gone** (new)        | The rule `deleteMovie` on the client keeps: a `204` and a `404` both mean done. The goal of a **Delete** is that the **Movie** is not in the library, and a `404` says exactly that — treating it as failure would leave a stale page whose only working button re-asks a question the server has already answered.                                                                                                                                                                                                                                                                                         | idempotent delete, 404-as-success            |
| **Best-effort cleanup** (new) | The order every deletion of media in the app follows: the row commits, _then_ the bytes go, and a failure to remove them is swallowed. **Superseded file** and **Delete** both keep it. The library is the source of truth: a stranded folder is a cost nobody can reach, a ghost row is a film the **Family** can open and fail on.                                                                                                                                                                                                                                                                        | transactional delete, two-phase, rollback    |
| **Stranded folder** (updated) | A **Movie folder** left under the **Managed media directory** after its row is gone — a locked file, most likely a video the stream route still had open when the **Delete** ran. It surfaces, silently, in the **Storage report**: **Space used** counts its bytes, the title count does not (`15-settings-hub` Q17). Nothing yet names it. Not what an edit reserves: since log 51's follow-up (Q26) an edit records the folder it reserves, or a refused one removes it.                                                                                                                                 | orphan folder, leak, leftover media          |

## Bulk import (new)

The one pass that fills the library from the family's spreadsheet and folder
tree — `13-bulk-import.md`. It is the only place in the app the server is
handed a folder to walk, which is why folder-path autofill lives here and
nowhere else.

| Term                             | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Aliases to avoid                              |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **Bulk import** (updated)        | Reading a **Sheet**, walking every listed **Library folder**, matching each **Sheet row** to a **Source folder**, and copying every confident match into the library as a **Movie** — the whole of `/import`, from _Start import_ to _Finish_. Initiative `bulk-import`. Log 40: the sheet run reads every listed **Library folder** rather than a typed root, and a row for a title the library already holds is no longer skipped — it takes its **Sheet fills** and raises its **Sheet differences**.                                                                                                                                                                                                                                                                                                                                                   | import, ingest, migrate, the importer         |
| **Sheet** (new)                  | The spreadsheet a **Bulk import** reads — `.xlsx` or `.csv`, first worksheet, first row the header — whose columns are found by name through a synonym table; only a title column is required.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | spreadsheet, Excel, the list, CSV             |
| **Sheet row** (new)              | One line of the **Sheet** as read: a title, and whatever else its recognised columns held (year, genres, director, cast, synopsis, rating, watched). A row with no title is skipped and logged, never a **Problem**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | record, entry, line                           |
| **Source folder** (updated)      | One title's own directory under a **Library folder** — found by the scan rule _a folder holding a video file is a Source folder; one holding none is descended_. Recorded on the **Movie** (and a **Show folder** on its **Series**) as `library_folder_id` plus `source_folder`, **relative to that Library folder**, by the import or **Folder scan** that added or recognised it. Never written to but by a **Write target**. Distinct from the **Movie folder**, which is the app's copy of it.                                                                                                                                                                                                                                                                                                                                                        | movie folder (wrong), film folder, the folder |
| **Title key** (new)              | The normalised form of a title or a **Source folder** name that matching compares — lower-case, diacritics stripped, dots, underscores and hyphens to spaces, every trailing year or quality tag (`1080p`, `720p`, `2160p`, `4K`) dropped for as long as one is there, letters, digits and single spaces only — so `Die.Hard.1988.1080p` and "Die Hard" answer the same key. `titleKey`, pure, in `import-backup/`.                                                                                                                                                                                                                                                                                                                                                                                                                                        | slug, normalised title, fuzzy key             |
| **Match** (new)                  | A **Sheet row** paired with exactly one **Source folder** whose **Title key** equals its own (and whose year agrees, when both carry one), that folder holding exactly one video — two folders is `ambiguous`, none is `no-folder`, and a folder with no video or more than one is `no-video`. Matches import during the **Importing** phase without a human looking; anything short of one is a **Problem**.                                                                                                                                                                                                                                                                                                                                                                                                                                              | hit, confident match, auto-match              |
| **Current run** (new)            | The one **Bulk import** the server holds in memory at a time — `GET /api/import/current` — from _Start import_ until cancel or the next start. Its phases are **Scanning**, **Importing** and the **Review step**; a second start while it is **Scanning** or **Importing** is `409`, and one over a run in the **Review step** lets that run go, as _Finish_ does. A restart of the app forgets it; the **Movies** it added are real rows and stay.                                                                                                                                                                                                                                                                                                                                                                                                       | session, job, import id                       |
| **Import phase** (new)           | Where the **Current run** is: **Scanning** (walking the run's **Library folders**, matching, the bar indeterminate), **Importing** (copying each **Match**, the bar counting `done / total`), or the **Review step**. The stepper's _Connect ✓ → Scan → Import_ draws it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | step, stage, state                            |
| **Activity log** (new)           | The **Current run**'s last 80 **Log lines**, drawn in the `LogConsole` molecule pinned to its bottom; a snapshot travels with every poll of `current`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | console, output, terminal                     |
| **Log line** (new)               | One entry of the **Activity log** — text and a kind (`info`, `scan`, `path`, `success`, `warning`, `error`) that sets its colour. A **Warning line** is the `warning` kind: a missing subtitle or poster, an unknown genre name — noted, never a **Problem**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | message, event                                |
| **Problem** (updated)            | A row or folder the **Current run** could not settle on its own, listed in the **Review step** with a kind, a title and a reason. **Hard** when the film is not in the library yet (`no-folder`, `ambiguous`, `no-video`, `no-row`, `failed`, `unplaced`); **soft** when it is but wants a look (`missing-meta`, no genre). Log 40 adds a second soft kind, `differs` — a held title whose **Sheet row** fills fields differently — and settles `differs`, `ambiguous` and `no-row` on the row itself.                                                                                                                                                                                                                                                                                                                                                     | issue, error, conflict, flagged row           |
| **Resolve** (new)                | Opening a **Problem** on the **Movie form** in **Import context** — `/edit?problem=<id>`, or `/edit?movie=<id>&problem=<pid>` for a soft one — prefilled from the **Sheet row** and the **Source folder**'s **Found files**; _Save & continue_ imports it and closes the **Problem**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | fix, handle, edit the row                     |
| **Dismiss** (new)                | Closing a **Problem** without importing anything — `DELETE /api/import/current/problems/:id`. The **Review step**'s _Skip_ and the form's _Skip this one_ both do exactly this, and so does the save after a soft **Resolve**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | skip (as a verb in code), ignore, drop        |
| **Import context** (new)         | The **Movie form** opened by **Resolve**: the accent banner "Resolving import · {title}", the fields prefilled, the labels _Save & continue_ / _Skip this one_, and a save that posts to the **Current run** rather than `/api/movies`. The third of the form's contexts beside add and **Edit context**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | import mode, resolve mode                     |
| **Found file** (updated)         | A **File slot** filled from a **Source folder** during **Resolve**, or since log 48 by a **Show folder pick** or a movie video the **Path bridge** named — `{ kind: 'found'; path; filename }`, an absolute path, travelling as that path and made a **Placed video** by the server. On save it travels as that path: a **Resolve** copies it **only from under the Current run's Library folders**; an add copies a found path from anywhere absolute, and links it only under a listed **Library folder**; beside **Stored file** and **Picked file**, the third and last kind.                                                                                                                                                                                                                                                                          | scanned file, matched file, source file       |
| **Copy-in** (updated)            | `Media.copyIn(folder, sourcePath, signal)`: a **Found file**'s bytes copied from a **Library folder** into a **Movie folder**, answering its **Stored path**. A read stream piped under the run's cancel signal rather than the `fs.copyFile` the session first asked for, because a 12 GB copy has to be stoppable partway with no half-file left for the folder's rollback to miss. The **Bulk import** counterpart of the form's `storeUpload`; **Managed copy** with a path for a source instead of a request part. Never a move. A run in **Link** mode never calls it for a video, only for the art and subtitles beside it (log 41).                                                                                                                                                                                                                | move, link, ingest, transfer                  |
| **Already in library** (updated) | A title an import finds that the library already holds — first by its **Source folder** being on record (same **Library folder**, same `source_folder`, whatever the title now says), then by the **Held video** rule (log 51), then by the **Missing video** rule, else by **Title key** and year, passing over a film whose video is a **Missing video** wherever a found video is at stake (log 51 follow-up); every later rule then records its Source folder, and a missing film found by evidence is **Found again**. Skipped with an `info` **Log line**, neither a **Match** nor a **Problem**; a held show still gains its new episodes. What makes re-running an import or a **Folder scan** harmless. Log 40: in a sheet run it is reached with or without a folder, and is where **Sheet fills** are written and **Sheet differences** raised. | duplicate, dupe, conflict                     |
| **Enrichment** (updated)         | Filling what the **Sheet** left blank from **TMDB**, over the library already imported — its own initiative (`enrichment`, design log 23) and its own screen, `/enrich`. Keyed by title + year; never a second scanner, never the household **Rating**. See _Enrichment_ below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | TMDB import, metadata fetch, lookup           |

## Export (new)

The library written back out as one spreadsheet — `14-export.md`. The mirror of
**Bulk import**: what the **Sheet reader** takes in, the **Sheet writer** puts
out, and an exported sheet re-imports.

| Term                           | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Aliases to avoid                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| **Export** (updated)           | Writing the whole collection — every **Movie** and **Series**, A–Z by title — out as one **Export folder** in an **Export format** at an **Export destination** — `POST /api/backup`, written by the server straight to that folder (log 31). Was `GET /api/export/:format` saved to Downloads by the browser (log 14), which was retired in the Export options refactor (issue 283). The `⬇ Export to CSV` row of the **Library section** is its one door.                                                                                                                                                                                                                                      | backup, dump, download library, sync      |
| **Export dialog** (updated)    | `feat.ExportModal` → `features/import-backup/BackupModal`: the **Modal** the row opens, with two faces — the idle face (the **Format cards**, _Save to_ with the **Export destination**, the **Folder name field** holding the **Export name**, the **Export summary**'s title count at its heading's right, the **Include toggles**, the **Export columns** as pills, _Export as CSV / Excel_ and _Cancel_) and **Export ready**. Owns `useExport`; opened and closed by the **Library section**. Closed while the request is in flight, it drops the redraw and not the export: the folder is still written.                                                                                   | export modal, export screen, export page  |
| **Export format** (new)        | `csv` or `xlsx` — `BACKUP_FORMATS` in `src/types/backup.ts`. Chosen on a **Format card**; `csv` on every open. The row's own label says CSV and means the dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | file type, extension, Excel mode          |
| **Format card** (new)          | One selectable **Export format** in the **Export dialog** — a label, a line under it and an 18px radio dot, on the accent-soft fill when selected. `components/ChoiceCard`, a `role="radio"` in a group labelled _Format_.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | format chip, segmented control, toggle    |
| **Export columns** (retired)   | **Retired** by log 58 for the **Sheet columns**. Was: The header of the **Titles sheet**, both kinds, in order — Type, Title, Year, Runtime, Genres, Director, Cast, Synopsis, Rating, Status, Favorite, Seasons, Episodes, Subtitles, Poster, Backdrop — `EXPORT_COLUMNS`: every field an overview page draws plus log 14's eight, which keep their order and cell rules. A series' Year is its **Year range**, its creator sits under Director (the reader's rule), its Status is read off its episodes. Poster and Backdrop are paths relative to the sheet, blank when no file travelled. Never changed by the options. The **Episodes sheet** has its own header, `EXPORT_EPISODE_COLUMNS`. | fields, headers, column picker            |
| **Export file** (updated)      | The sheet inside an **Export folder**, named by the **Export name**: `familyflix-collection_08-10-2026.xlsx` (the **Titles sheet**, then the **Episodes sheet** as a second worksheet) or `.csv` (Titles) beside `…-episodes.csv`. A UTF-8 BOM on each CSV so Excel reads diacritics. Was `family-library.csv` in Downloads (log 14); that download path, `EXPORT_FILENAME` and `fetchExportFile` with it, was retired in the Export options refactor (issue 283).                                                                                                                                                                                                                               | the download, the CSV, output             |
| **Export summary** (updated)   | `GET /api/backup` → `{ movieCount, seriesCount, episodeCount, defaultDestination, defaultName }`: the **Export** described before it is written — the `N titles` label on the _Folder name_ label row, and the two defaults the dialog starts at, the **Export destination** and today's **Export name**. `null` on the client until it lands; the count blank and the field empty if it never does.                                                                                                                                                                                                                                                                                             | row count, library size, preview          |
| **Sheet writer** (updated)     | `writeSheet(tables, format, name)` → the named files of one **Export file** — `server/src/import-backup/writeSheet/`, pure, the **Sheet reader**'s mirror: two worksheets in `xlsx` (path cells as hyperlinks), two CSVs in `csv`. The cell rules moved to `backupRows`, spelled once there.                                                                                                                                                                                                                                                                                                                                                                                                     | exporter, serializer, CSV builder         |
| **Sheet reader** (new)         | `readSheet(bytes, filename, onBlankTitle)` → **Sheet rows** — the name the glossary owed `server/src/import-backup/readSheet/` since log 13; the third parameter is what a row with no title is reported through. Now also reads a `Status` column as its watched column, so an **Export file** round-trips.                                                                                                                                                                                                                                                                                                                                                                                     | parser, importer, sheet loader            |
| **Save to computer** (retired) | `saveToComputer(blob, filename)` — the fetched bytes handed to the browser as an anchor download into Downloads (log 14, log 24 Q25). Retired in the Export options refactor (issue 283), with `stubDownload`, its test double: the **Export** is written by the server to an **Export destination**, and nothing else called it.                                                                                                                                                                                                                                                                                                                                                                | download helper, file save, write to disk |
| **Export ready** (updated)     | The **Export dialog**'s done face — a **Bare modal**: the tick in the watched-tinted circle, _Export ready_, "Saved `familyflix-collection_08-10-2026` to `E:\Movies` with N titles.", _Done_ — the folder actually written (numbered if the name was taken) and its destination, each in mono. When the **Export summary** never landed the count clause goes. Reached only on a `201`; a refusal shows its sentence under the field it names and keeps the idle face.                                                                                                                                                                                                                          | success state, confirmation, done modal   |

## The Settings hub (new)

The **Maintainer**'s hub at `/settings` — `15-settings-hub.md`. Four groups
on one **Maintainer surface**; each group a heading over rows or a card, each
row a fact the app can answer truthfully, and no control drawn whose mechanism
does not exist yet.

| Term                                      | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Aliases to avoid                             |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Settings hub** (new)                    | `page.SettingsPage` → `pages/SettingsPage`: the header, then the **Library**, **Playback**, **Storage** and **About** groups in that order, on `MaintainerLayout` at 780px. The one door to every other maintainer screen.                                                                                                                                                                                                                                                                                       | settings page, preferences, admin, config    |
| **Settings group** (updated)              | One uppercase **Group heading** and what sits under it — the **Library section**'s rows, or a **Section card** for Playback, Display, Network, Storage and About (the **Display group** joined in log 27). `features/settings/<Name>Section/`, furniture in `features/settings/section.styles.ts`.                                                                                                                                                                                                               | panel, block, category                       |
| **Section card** (new)                    | The surface card a **Settings group** draws its rows in — `Card` in `section.styles.ts`, with `Divider`, `ItemTitle` and `ItemDesc` for the rows inside it. The Library group has none: its rows are **Action rows**.                                                                                                                                                                                                                                                                                            | box, panel, tile                             |
| **Codec report** (updated)                | `feat.CodecManager` → `features/settings/CodecManager`, on the **Codecs page** since `26-codecs-page`: the _Playback component_ group (the **Component row**, then the **Component drop zone**) over the **Formats group** (the **Codec summary** over one **Codec row** per `CodecRowModel`) — read from `GET /api/playback/capabilities` and redrawn from what the two component writes echo. Since `16-component-upload` it installs and removes the one thing it truthfully can: the **Playback component**. | codec manager, codec list, formats panel     |
| **Codec row** (updated)                   | One row of the prototype's row template — the microchip tile, a name, mono chips, the size cell, a **Status pill**, and a ✕ or the 32px spacer — `features/settings/CodecRow` over a `CodecRowModel`, drawn 1:1 since `16-component-upload` Q10. A codec's row has `—` for a size and the spacer; the **Component row** is the same molecule with both filled.                                                                                                                                                   | codec item, format line                      |
| **Format catalogue** (new)                | The codecs a family folder is made of — `h264`, `hevc`, `vp9`, `av1`, `mpeg4`, `ac3`, `dts`, `aac` … — each with the prototype's display name and its **Container chips**, in the order the report draws them. Display vocabulary in `features/settings/codecView/`; a decoder the catalogue does not name is not a row, and a catalogued codec nothing decodes is not one either.                                                                                                                               | codec table, known codecs, whitelist         |
| **Container chips** (new)                 | The small mono pills on a **Codec row** — `.mkv`, `.mp4` — naming the containers that format usually arrives in. Display only: nothing decides a **Playback path** from them.                                                                                                                                                                                                                                                                                                                                    | extensions, ext chips, file types            |
| **Status pill** (updated)                 | Four words in the prototype's two colourings: **Built-in** (`native`) and **Default** in the faint one; **Installed** (`via-component`) and **Uploaded** in the watched green. The first pair says how a codec is decoded, the second where the **Playback component** came from.                                                                                                                                                                                                                                | badge, tag, support label                    |
| **Codec summary** (new)                   | The line above the rows: `N formats enabled · M from the playback component`, or `… · no playback component` — `codecSummary` in `codecView`. A copy amendment of the prototype's "added by you", which is false of a bundled build.                                                                                                                                                                                                                                                                             | summary label, count line                    |
| **Settings** (new)                        | The household's preferences — `GET /api/settings` → `{ subtitleLanguage }`, defaults applied on the server. One row per key in the `settings` table (migration 3), behind `Storage.settings()` in `library/`: the one SQLite door, and a preference about the library's own subtitles is the library's. Never `localStorage`, which is a device's and is not backed up.                                                                                                                                          | preferences, config, options, prefs          |
| **Preferred subtitle language** (updated) | The first **Setting**, sibling of the **Preferred audio language** since log 46: which **Subtitle** becomes the **Subtitle track** when CC is pressed. Chosen from the **Language pool** in the Playback group's _Preferred subtitle language_ dropdown, written by `POST /api/settings/subtitle-language { value }` (a **Single-signal write**), read by the player and handed to `preferredSubtitle` — the slot log 10 Q8 left. `English` until set.                                                           | default language, sub lang, language setting |
| **Auto-on toggle** (updated, retired)     | The _Turn on automatically_ **Toggle**, once drawn `disabled` beside the **Coming soon pill**; dropped from the prototype and the Playback card in `043b557`. Auto-on subtitles stay 🧭 roadmap (log 10 Q7); the **Subtitle choice** carries "on" only within a sitting.                                                                                                                                                                                                                                         | subtitles switch, auto subtitles             |
| **Coming soon pill** (new)                | The small uppercase pill beside a row whose control is drawn but not yet live — the **Auto-on toggle**'s. The prototype's own affordance for "designed, not shipped"; the only one this hub has, which is why controls without it are not drawn rather than disabled.                                                                                                                                                                                                                                            | beta tag, disabled label, soon badge         |
| **Toggle** (new)                          | `prim.Toggle` → `primitives/Toggle`: the switch atom — `role="switch"`, `aria-checked`, `aria-disabled`, a 46×26 track and a sliding knob, named by its `label`. Reusable for any on/off **Setting**.                                                                                                                                                                                                                                                                                                            | switch, checkbox, slider                     |
| **Storage report** (new)                  | `GET /api/storage` → `{ mediaPath, bytesUsed, movieCount }`: the **Managed media directory** described — its absolute path, **Space used**, and the title count off `countMovies()`. Drawn by `features/settings/StorageSection`.                                                                                                                                                                                                                                                                                | disk usage, storage info, stats              |
| **Space used** (new)                      | The bytes of every file under the **Managed media directory** — `spaceUsed(root)` in `server/src/media/spaceUsed/`, a walk that answers `0` for a root not there yet and never throws — written by `formatBytes` (1024-based, one decimal: `18.4 GB`). Counts a **Stranded folder**; the title count does not.                                                                                                                                                                                                   | disk space, size on disk, usage              |
| **App version** (new)                     | `__APP_VERSION__`, `package.json`'s version baked in at build by Vite's `define`, in mono on the About card. `0.0.0` until the packaging initiative sets one — the card says what the build is, not what it will be.                                                                                                                                                                                                                                                                                             | build number, release, semver                |
| **Playback component upload** (updated)   | The `component-upload` initiative (`16-component-upload`): the prototype's dashed _Add a codec pack_ zone wired to the **Component slot** — two **Component binaries** in one drop, a **Verified component**, a **Component swap** under the running server, and the **Component row** carrying the size and the remove the codec rows never had.                                                                                                                                                                | codec pack upload, add codec, ffmpeg upload  |

## The Playback component upload (new)

The `component-upload` initiative — `16-component-upload.md`. The one thing on
the **Codec report** that can truthfully be added or removed is the
**Playback component** itself, and this is the vocabulary of adding and
removing it: a slot it lives in, the two files it is made of, a swap that
cannot half-happen, and one row that says which one is live.

| Term                          | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Aliases to avoid                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **Component slot** (new)      | The writable directory an **Uploaded component** lives in — `FAMILYFLIX_COMPONENT_PATH`, default `./playback-component`, Electron's `userData/playback-component` — and the object over it: `createComponentSlot(slotDir, env, seams)` in `server/src/playback/componentSlot/` — the third argument carrying `verify` and `rename`, both injected so a machine with no FFmpeg and no Windows lock can still assert the swap — answering `current()`, `info()`, `receive()` and `remove()`. Resolved ahead of the installer's slot and `PATH`. | ffmpeg folder, plugin dir, component path     |
| **Uploaded component** (new)  | The pair at `<slot>/current/`, put there by the maintainer through the zone. The only component a remove can take out; the **Status pill** says **Uploaded** for it.                                                                                                                                                                                                                                                                                                                                                                          | custom ffmpeg, user component, installed pack |
| **Default component** (new)   | The component `ffmpegBinary(env)` resolves when nothing is uploaded — the installer's build on the family's machine, `PATH`'s on a dev one. What a remove falls back to; not removable, because it is not the maintainer's. The pill says **Default**.                                                                                                                                                                                                                                                                                        | bundled, built-in component, system ffmpeg    |
| **Component binary** (new)    | One of the two files a **Playback component** is made of — `ffmpeg` or `ffprobe` — told apart by filename alone: `componentBinary(filename)` in `server/src/playback/componentBinary/` answers `'ffmpeg'`, `'ffprobe'` or `null`: the binary's own word, lowercased, optionally followed by a `-` and whatever the build called itself, optionally under a `.exe` — so a build downloaded as `ffmpeg-7.1.exe` resolves, and `myffmpeg.exe` and `ffmpeg.dll` are halves of nothing. Stored under the platform's own name, never the client's.  | executable, exe, the ffmpeg file              |
| **Incoming component** (new)  | An upload begun and not yet live: `slot.receive()` empties `<slot>/incoming/`, `take(binary, bytes)` pipes each part to its name, and `install()` either becomes the **Component swap** or refuses — `incomplete`, `not-a-component`, `in-use`, and `failed` for a swap stopped by neither the lock nor the pair — and discards the folder.                                                                                                                                                                                                   | pending upload, staging, temp component       |
| **Verified component** (new)  | An incoming pair that `verifyComponent(pair)` has run: `ffmpeg -version` and `ffprobe -version` both exit `0` and open with `ffmpeg version` / `ffprobe version`. The only test the slot applies before a swap; the same trust `FAMILYFLIX_FFMPEG_PATH` already extends.                                                                                                                                                                                                                                                                      | validated, checked, sanity-checked            |
| **Component swap** (new)      | How a **Verified component** goes live: `current/` renamed to `previous/`, `incoming/` renamed to `current/`, `previous/` removed, `current()` recomposed. A directory rename, never a file overwrite, so a Windows lock on a running `ffmpeg.exe` fails the first rename with nothing moved — the **In-use refusal**.                                                                                                                                                                                                                        | overwrite, replace in place, hot swap         |
| **In-use refusal** (new)      | The `409` both component routes answer when the live pair is locked by a conversion in flight — _The playback component is in use. Stop the film that's playing and try again._ A refusal, never a kill: the family's film is not stopped by the maintainer's drop.                                                                                                                                                                                                                                                                           | locked, busy, EBUSY                           |
| **Component info** (new)      | `PlaybackComponentInfo { source, bytes, files }` — `PlaybackCapabilities.component` since this initiative, `null` for a machine with none: where the live component came from (`'default'` / `'uploaded'`), its two files' bytes summed, their basenames. What the **Component row** draws.                                                                                                                                                                                                                                                   | component metadata, component flag            |
| **Component row** (new)       | The prototype's row template drawn once more, last among the rows, for the one thing that has a size and a remove: the microchip tile, _Playback component_, the two basenames as chips, the bytes through `formatBytes`, **Default** or **Uploaded**, and `RemoveButton` on an uploaded one or the spacer on a default one. `componentRow(report)` in `codecView`; absent when the component is.                                                                                                                                             | ffmpeg row, component line, pack row          |
| **Component drop zone** (new) | `ComponentDropZone` in `features/settings/`: the dashed _Add a codec pack_ zone — a `<label>` over a visually hidden `<input type="file" multiple>`, taking a drop or a pick of the two **Component binaries**, drag-over drawn as the prototype's hover. Three faces: **idle**, **busy**, **refused**.                                                                                                                                                                                                                                       | uploader, file drop, codec pack zone          |
| **Upload state** (new)        | `UploadState` on `useCapabilities`: `idle`, `busy` (with `install` or `remove` as its action), or `refused` with the reason the route gave — the server's `error` on `400` / `409` / `422`, a fixed line otherwise. Replaced and removed are not states: the report the route echoes is the feedback.                                                                                                                                                                                                                                         | upload status, progress, error state          |
| **Refused face** (new)        | The zone's third face: the title as drawn and the line in the danger ink carrying the reason — the **Setup step**'s danger line in the zone's own geometry, a prototype amendment. It stays until the next attempt. Silence on a refusal was rejected: a `.dll` dropped by a parent following the old copy must not do nothing.                                                                                                                                                                                                               | error message, validation error, toast        |

## Software update (new)

The `software-update` initiative — `17-software-update.md`. The row the About
card has never drawn, the notifications it pushes, and the feed behind both. The
vocabulary separates three things the word "update" runs together: the
**Release** that exists on GitHub, the **Update offer** that has already been
downloaded onto this machine, and the **Install** that replaces the running
app.

| Term                          | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                    | Aliases to avoid                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| **Software update** (updated) | The About card's first row — the state of this machine's copy of FamilyFlix against the **Release feed**, in four faces: offered, installing, checking, idle; every disabled face is `Button size="md" disabled`, and the checking face is amended into the prototype before it is built (log 17 Q44–Q45). `SoftwareUpdateRow` in `features/software-update/`, mounted by `AboutSection`; absent entirely when there is no **Update bridge**. | upgrade, patch, version check    |
| **Update offer** (new)        | A **Release** newer than the **App version** that has **already been downloaded** to this machine and is waiting to be installed. The only kind of update any surface announces — auto-download is on, so "available" never means "found but not fetched".                                                                                                                                                                                    | available update, pending update |
| **Offered version** (new)     | The version string of an **Update offer**, from the updater's own event. Drawn in the row's accent line and the offer snackbar, and never interchanged with the **App version**.                                                                                                                                                                                                                                                              | new version, latest version      |
| **App version** (updated)     | `__APP_VERSION__`, `package.json`'s version baked in at build by Vite's `define`, in mono on the About card. `0.1.0` since `25-desktop-packaging` Q23, moved by `npm version` from the first **Release** on. What is **running** — the **Offered version** is what is waiting.                                                                                                                                                                | build number, release, semver    |
| **Update check** (new)        | One ask of the **Release feed**, answering `none` / `found` / `refused` / `unavailable`. Runs once per launch, silently, and again whenever **Check for updates** is pressed — a pressed check always gets an answer, a launch check never speaks.                                                                                                                                                                                            | poll, sync, refresh              |
| **Last checked** (new)        | `lastCheckedAt` — an ISO stamp advanced only by an **Update check** that got an answer, so the row's _Last checked just now_ can never mean _last tried_. `null`, and the label absent, until one does.                                                                                                                                                                                                                                       | last sync, last poll             |
| **Update bridge** (updated)   | `window.familyflix.updates` — `current()`, `onStatus()`, `check()`, `install()`: the only way the renderer reaches the updater. Defined by `electron/preload.ts` (flat, wiring only, the third CJS bundle) over the four `UPDATE_CHANNELS` in `src/types/update.ts`; typed in `src/types/familyflix.d.ts`, optional; read in one unit (`updateBridge/`), `null` in a browser, which is a state and not an error.                              | IPC, preload API, electron api   |
| **Release feed** (updated)    | The **published** GitHub Releases of `carlos-rezai/FamilyFlix`, read by `electron-updater` through the `app-update.yml` the `publish` block writes into every **Installer** from 0.2.0 on. Public, so nothing authenticates. A **Draft release** is not on it. One of the app's two outside sources — **TMDB** came first (log 23) — and failing to reach it is silence.                                                                      | update server, CDN, channel      |
| **Seen version** (new)        | The **App version** this machine last ran, kept in `localStorage` (`seenVersion/`) so the launch after an install can say _FamilyFlix updated to 1.1.0._ once. Absent on a fresh install, where there is nothing to have changed from.                                                                                                                                                                                                        | previous version, last version   |
| **Update offer snackbar**     | The one actionable **Snackbar** the update flow pushes: _Update available · FamilyFlix 1.1.0 is ready to install._ with **Update now**, once per renderer load, anywhere in the app. Retracted by `SoftwareUpdateNotice` when the **Update status** turns `installing` from the row. It reaches the family, which is safe because installing at quit is what would have happened anyway.                                                      | update banner, update prompt     |
| **Update status** (new)       | `{ offered, lastCheckedAt, installing }` — what `createUpdates` in main holds and pushes whole on every change (`onStatus`), and what `current()` answers on mount. One stream for both surfaces, so the row and the snackbar cannot disagree about an install either one started (log 17 Q37).                                                                                                                                               | update state, updater info       |
| **Install** (new)             | Replacing the running app with the **Offered version**. Two ways: **Update now** — `installing`, then the **Ordered shutdown**, then `quitAndInstall(false, true)` — the one-click installer's progress window shown — and a relaunch (log 17 Q38, amended 2026-10-17) — or at quit, `autoInstallOnAppQuit`, silently and with no relaunch, which is the family's path.                                                                       | upgrade, apply update, restart   |
| **Release** (new)             | A version on GitHub Releases, tagged `v<version>` by `npm version` (whose commit reads `chore: [release] v<version>`, `.npmrc`'s `message`) and built by `.github/workflows/release.yml` on the tag: the **Installer**, `latest.yml` and the blockmap. Born a **Draft release**. The first is `v0.2.0`; 0.1.0 is never one (log 17 Q47).                                                                                                      | build, version, deploy           |
| **Draft release** (new)       | A **Release** the workflow has uploaded and the maintainer has not published — invisible to `electron-updater`. The **Package smoke** is run against its **Installer**, and **publishing the draft is the release** (log 17 Q48).                                                                                                                                                                                                             | prerelease, staging, beta        |

## The Snackbar system (new)

The app's one channel for something that happened away from where the family is
looking — its own initiative (`snackbar`, design log 18), built before its first
caller because that caller waits on Electron and this does not.

| Term                           | Definition                                                                                                                                                                                                                                                                                                                                               | Aliases to avoid                     |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Snackbar** (updated)         | The transient bottom-right card — `components/Snackbar/`, one **Snackbar variant**, an optional title, a message, an optional action, a ✕. Presentational to the last prop: it owns no timer and no state, and the thing that unmounts it is the **Snackbar stack**.                                                                                     | toast, notification, alert, banner   |
| **Snackbar variant** (updated) | Which of `info` / `success` / `warning` / `error` a **Snackbar** is, drawn as its bar, glyph and action colour off the matching status token — and as its role: `status` for the first two, `alert` for the last two. All four ship, because the prototype declares four.                                                                                | severity, level, type                |
| **Snackbar stack** (updated)   | The fixed bottom-right `column-reverse` column the **Snackbars** queue in, newest nearest the corner — `App/SnackbarProvider/`, which owns the queue, the ids and every timer. Always mounted, empty or not — invisible either way, and one branch fewer; the live regions are the cards, not the column. Nothing in it is capped, deduped or coalesced. | toast host, snackbar queue, notifier |
| **Snackbar notice** (new)      | What a caller hands `notify` — `{ variant, title?, message, action? }`, `SnackbarNotice` in code, answered with the id it can be retracted by. Named in full because **Player notice** is already a term; the two never share a word. It carries no duration and no `dismissible`: one rule covers the first, and the second is always true.             | notice, snack, payload, toast data   |
| **Actionable snackbar** (new)  | A **Snackbar notice** carrying an `action` — the one kind that **persists** until it is actioned or dismissed. Every other notice dies at **5s**. That is the whole timing rule, and there is no per-notice override of it.                                                                                                                              | persistent toast, sticky snackbar    |

## The Back-to-top FAB (new)

The one press that returns the **Browse home** to its top — its own initiative
(`back-to-top`, design log 19), the last renderer-only slice before the
Electron shell. Three units: a glyph-holding circle, the control that mounts
it, and the line it appears past.

| Term                       | Definition                                                                                                                                                                                                                                                                                                                                                                                                    | Aliases to avoid                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **FAB** (new)              | The floating action button — `components/Fab/`, a `styled(IconButton)` face: an accent circle at 28px from the bottom-right corner, the near-black ink, the accent shadow, and a lift on hover. Holds one of two glyphs (`arrow-up`, `plus`), is named by a required `label`, and owns no state: it does not know there is a threshold, and the thing that mounts it decides. Say _FAB_, not _Fab_, in prose. | floating button, action button, round button     |
| **Back-to-top** (new)      | The control that mounts a **FAB** over `MainLayout`'s body once it is past the **Scroll threshold** and rides it back to the top on a press — `components/BackToTop/`, given the body as a ref. Mounted by the **Chrome**, not by a feature or the page: the body is where the scrolling happens, so the chrome is what knows how far it has gone. Mounts and unmounts; never fades.                          | scroll-to-top, jump to top, the arrow, up button |
| **Scroll threshold** (new) | The one line on the body past which **Back-to-top** shows its **FAB**: `scrollTop > 420`, strictly, the prototype's number. Read on every scroll and once on attach, because a screen returned to by Back is already past it before anyone touches the wheel.                                                                                                                                                 | fold, offset, trigger point, show-at             |

## Back navigation (new)

How a screen is left — its own initiative (`back-navigation`, design log 20),
step 3 of the build order, ahead of the Electron shell because it is the app's
own seams. One rule over every screen, and the prototype's stateless screen
switcher translated onto the router's real history.

| Term                     | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Aliases to avoid                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Back rule** (updated)  | The one way any screen is left — `useGoBack(fallback)` in `src/hooks/`: a **History step**, or the screen's **Landing** when there is no history behind it. In a line: _arriving pushes, leaving steps_. Every way onto a screen is a push; every way off it that means "done here" — Back, Escape, a save, a Skip, a Delete — is a step. No screen has a rule of its own; moving _within_ a screen is the third shape, a **Sideways move**.                                                                                                                                                                                                   | back logic, exit handling, navigation rule      |
| **History step** (new)   | `navigate(-1)`: returning to the entry behind, as it was left — sort, filters and scroll intact, because `useRestoredScroll` keys on the entry. What a **Leaving** is; a push of the same URL is a different entry and a fresh screen, and leaves a duplicate the next Back walks into.                                                                                                                                                                                                                                                                                                                                                        | go back, pop, navigate back, return             |
| **Leaving** (updated)    | Any control that takes the family or the maintainer off the screen they are on: the **Back button**, Escape in the player, _Save changes_, _Save & continue_, _Skip this one_, Cancel, the Delete dialog's confirm. All of them are **History steps** except the three **Fresh homes** and **Add and sync**'s leaving, which is neither: a replace onto the title's page, then a push onto the **Enrichment flow** over it.                                                                                                                                                                                                                    | exit, navigate away, close, dismiss             |
| **Landing** (updated)    | A screen's own destination for the no-history case (the session's first entry: a deep link or a reload, and still after a **Sideways move** made on it), pushed so the screen it lands on has a Back of its own. The library by default; the player's is its **Movie detail page**, Import's is Settings, the **Movie form**'s is where its **Form context** came from: the **Review step** in **Import context**, the movie for an edit, Settings for an add; the **Series page**'s is the **Series tab**, the **Season page**'s its **Series page**, an **Episode**'s player its **Season page**. Read off the URL, never off fetched state. | fallback route, default route, home for, origin |
| **Fresh home** (updated) | The three **Leavings** that are pushes and not steps: the **Movie form**'s _Add to library_ (with **Add and sync** off), Bulk import's Finish — the prototype's `goBrowse()`, a new entry on the **Browse home** at the top with nothing filtered, the film just added on its shelf — and a **Factory reset**'s `location.assign('/')`, the one that also reloads, so every provider starts from nothing (log 37 Q8). A push rather than a replace: nothing the app draws can tell the two apart, and one rule with a third shape is two rules.                                                                                                | go home, browse, reset, replace                 |

## Motion & interaction states (new)

How a control or a card answers the pointer and the keyboard — its own
initiative (`motion`, design log 21), step 4 of the build order, the
prototype's COMPONENT-SPEC §2a laid over the surfaces already built.

| Term                           | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Aliases to avoid                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Interaction contract** (new) | The one three-state model — **Hover**, **Press**, **Keyboard focus** — every interactive surface follows, in one of two disjoint vocabularies: **Controls** signal with colour, **Cards** signal with elevation. COMPONENT-SPEC §2a; in code the fragments of `styles/interactionStates/`. A new state is added to the contract first, never to one component.                                                                                                                   | motion spec, hover rules, interaction guidelines |
| **Control** (new)              | A surface in the colour vocabulary — `Button`, `Chip`'s selectable shape, `IconButton` and every `styled(IconButton)`, the **Filter dropdown**'s trigger. Its **Hover** changes fill (and border) and never adds a shadow, its **Press** shrinks (a `Button`'s darkens as well), its **Keyboard focus** is a **Focus ring**. Composes `controlStates(press)`.                                                                                                                    | button (for the class), clickable, widget        |
| **Card** (updated)             | A surface in the elevation vocabulary: the **Poster card**, the **Continue card**, the **Season card**, the **Playlist card** and the two **Row cards**. It signals with size and shadow and never recolours its fill; its **Keyboard focus** adds a 2px outline 4px out. What its **Hover** and **Press** do is in _Motion_, under log 93.                                                                                                                                      | tile (for the class), item                       |
| **Hover** (new)                | The pointer's state over a surface, entered at `durFast` on a **Control** and `durBase` for a **Card**'s transform. Never the only carrier of information: whatever it reveals has a non-hover way in.                                                                                                                                                                                                                                                                           | mouse-over, highlight                            |
| **Press** (new)                | The `:active` state, always faster than **Hover** — `60ms` on a **Control**, `70ms` on a **Card**, each written once in its fragment; never equalised. A **Control**'s press transform is its own (`scale(.98)`, `.97`, `.94`, `.92`), written at doubled specificity (`&&`) so no **Hover** out-ranks it — a press is always also a hover. An `IconButton` extension inherits it; one whose press differs, or that positions with `transform`, writes its own at the same rank. | click state, active state, tap                   |
| **Keyboard focus** (new)       | `:focus-visible` only — what a keyboard user sees and a mouse click never draws: a **Focus ring** on a **Control**, a 2px outline at 4px offset on a **Card**.                                                                                                                                                                                                                                                                                                                   | focus, outline, selection                        |
| **Focus ring** (new)           | The 3px `box-shadow` in `focusRing` a **Control** wears under **Keyboard focus** — the accent's hover shade at 55% alpha, one of the **Accent scale**.                                                                                                                                                                                                                                                                                                                           | focus outline, glow, halo                        |
| **Accent scale** (new)         | The accent's five derivatives — `accentHover` (+18% toward white), `accentPress` (−12% toward black), `accentSoft` (14% alpha), `accentLine` (32% alpha), `focusRing` (hover at 55%) — computed by `accentScale(accent)` inside the theme factory `createTheme`; never spelled as literals, never aliased to the accent.                                                                                                                                                         | accent variants, accent palette, tints           |
| **Motion tokens** (new)        | `tokens/motion.ts` — `durFast` 120ms, `durBase` 180ms, `durSlow` 280ms and `easeOut` `cubic-bezier(.2,.7,.3,1)`, read as `theme.motion`; the only file that spells them. The **Press** durations are not tokens.                                                                                                                                                                                                                                                                 | timings, animation constants, easings            |
| **Reduced motion** (new)       | The one global `prefers-reduced-motion: reduce` block in `GlobalStyle` that collapses every transition and animation to ~0 — ported once, never per component.                                                                                                                                                                                                                                                                                                                   | motion off, a11y mode                            |

## Series (new)

The second kind of thing on the shelves, its own initiative (`series`, design
log 22), step 5 of the build order: a **Series** tab beside Movies, a
**Series page**, a **Season page**, **Episode** watch state, and the importer
and player learning what an **Episode** is. Everything additive — the
**Movie** flow is untouched.

| Term                            | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Aliases to avoid                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **Series** (new)                | A TV show in the library — one row in `series`, one **Poster card** on the **Series tab**, one **Series page**. Carries a title, a **Year range**, a creator, cast, synopsis, genres, a household **Rating** and a **Favorite**, and no watch state of its own.                                                                                                                                                                                                              | show (in code), TV show, programme, title     |
| **Episode** (new)               | One file of a **Series**, one row in `episodes`, numbered by **Season** and episode — the unit that is played, resumed and marked **Watched**, with exactly the movie's watch trio (`watched`, resume position, `last_watched_at`).                                                                                                                                                                                                                                          | ep, chapter, part                             |
| **Season** (updated)            | The **Episodes** of a **Series** that share a `season_number` — a number, not a row: there is no `seasons` table, and the one thing stored about a season is its **Season poster**, keyed by that number (log 39 Q1).                                                                                                                                                                                                                                                        | series (for a season), volume, part           |
| **Year range** (new)            | A **Series**' `year` and `end_year`, drawn in the prototype's three shapes: `2022` (they are equal), `2019–2023`, and `2021–` (`end_year` null, still running). Read from the **Sheet**'s _Year_ cell; a lone year is a finished run.                                                                                                                                                                                                                                        | airing years, run, dates                      |
| **Series tab** (new)            | The browse home at `?tab=series`, chosen by the **Library tabs**: an **Episode continue card** row over _All series_, a count line and a **Library grid** of **Poster cards**. The header's search, genre, rating and sort all apply to it.                                                                                                                                                                                                                                  | TV page, shows page, series section           |
| **Library tabs** (updated)      | The Movies / Series / Playlists **Pill tabs** first in the browse header: three **Controls** with `aria-pressed`, writing `tab` as a `replace`. Switching clears the search and keeps the filters. The **Kind tabs** are the same **Pill tabs** on the **Movie form**, over Movies and Series alone. Since log 49 their values are `LIBRARY_TABS`, and the Display group's _Start on_ row draws the same switch for the **Start tab**.                                       | tab bar, toggle, switcher, segmented tabs     |
| **Series page** (new)           | `/series/:id` — the movie page's hero shape for a **Series**: poster, **Year range**, season and episode count, read-only stars, genres, _Resume S02E04_, the heart, the progress line, synopsis, _Created by_ / _Starring_, over the **Season cards**. No ⋯ menu, no rating picker, no watched toggle. Its Back is `page.SeriesPage`'s 44px glass circle, icon-only — not the movie page's text pill.                                                                       | series detail, show page                      |
| **Season page** (new)           | `/series/:id/season/:n` — one **Season**'s **Episode rows** under the series title, _Resume E04_, the count line, _Mark season watched_, and the _Other seasons_ pills, over the series' **Detail backdrop**. Its **Landing** is the **Series page**.                                                                                                                                                                                                                        | episode list, season detail                   |
| **Season card** (updated)       | `components/SeasonCard/` — the 2:3 **Card** on the **Series page**: `S02` over its **Season poster**, else the series' gradient, a watched badge when the **Season** is complete, a bar when part-watched, and "8 episodes" or "3 of 8 watched" under _Season 2_.                                                                                                                                                                                                            | season tile, season art                       |
| **Episode row** (new)           | `components/EpisodeRow/` — one **Episode** on the **Season page**: 16:9 gradient thumbnail with a hover play glyph and resume bar, `S02E04` and the title, the air date, the **Resume label**, and a watched box that only marks. A **Card**; its box a **Control**.                                                                                                                                                                                                         | episode card, episode item, list row          |
| **Next episode** (new)          | `nextEpisodeOf`, in `utils/`: the first part-watched **Episode**, else the first unwatched, else the first. One rule for both build targets: the server answers it on the read, for a **Series** and for each **Season**, and a mark on screen derives it again. What _Resume_ / _Play_ on both pages plays; its first arm alone is what the **Episode continue card** shows.                                                                                                | up next (for this), resume target, current ep |
| **Episode continue card** (new) | A **Continue card** on the **Series tab** — one per **Series** with a part-watched **Episode**, reading `Harbor & Vine · S02E04` over the **Resume label**, ordered by last watched; it opens the player, not a page.                                                                                                                                                                                                                                                        | series continue card, resume card             |
| **Playable** (updated)          | What the **Player** is handed, and the only address it or its hooks and wire take: `{ kind: 'movie' \| 'episode'; id }`, choosing which of two parallel wires (`/api/movies/:id/*`, `/api/episodes/:id/*`) its reads and writes run over. One player, one set of rules, two kinds of file.                                                                                                                                                                                   | media item, video, source, track              |
| **Up next card** (new)          | `features/player/UpNextCard/` — the card in an **Episode**'s last 15s: the **Next episode** in series order, _Up next · in 12s_ counting down to the end of the file, _Play now_ and _Cancel_. Cancel means the next one does not play.                                                                                                                                                                                                                                      | autoplay prompt, next-up, countdown           |
| **Sideways move** (new)         | The **Back rule**'s third shape: a `replace` that swaps what one screen shows without adding a step — the _Other seasons_ cards and the **Up next card**. Back after either still reaches the screen before it.                                                                                                                                                                                                                                                              | replace navigation, swap, in-place nav        |
| **Fullscreen surface** (new)    | `features/player/PlayerScreen/` — what the player sends up to fill the screen: the black surface around the `Player`, unkeyed, so the remount a **Sideways move** to the next **Episode** is leaves fullscreen as it was. Leaving the player unmounts it, and fullscreen with it.                                                                                                                                                                                            | fullscreen wrapper, player shell              |
| **Show folder** (new)           | A **Source folder** grouping that is a **Series**: the parent of one or more **Season folders**, or a folder whose own videos carry an **Episode tag** (loose episodes). Found after the walk by `groupShows` until log 59 (retired; since then `numberShow` numbers a series' Title folder); everything else is a film.                                                                                                                                                     | series folder (for the source), TV folder     |
| **Season folder** (updated)     | A **Source folder** inside a **Show folder** whose name is `Season 1`, `Season 01`, `Seizoen 1` or `S01`, alone or followed by a separator and anything (`Season 1 (2008)`); or holds a standalone `S01` not followed by `E\d` (`Show.S01.1080p.WEB-DL`); or is `Specials`, season 0 (log 51). Its number wins over the filename's.                                                                                                                                          | season dir                                    |
| **Episode tag** (updated)       | The `S01E03` or `1x03` in an episode's filename — `episodeTag`, in `media/`, reads the season, the episode (the first of a multi-episode file) and the title after it, and `spellEpisodeTag` writes it back as `S01E03`. The only source of an episode number. On the client, `formatEpisodeTag` is its one spelling — `S02E04`, `S02` or `E04`.                                                                                                                             | episode code, SxxEyy, marker                  |
| **Series folder** (updated)     | One **Series**' directory under the **Managed media directory**, reserved like a **Movie folder** in the same namespace (`harbor-and-vine-2019`), with the **Episodes** under `season-01/` and the art at its top. Recorded as `media_folder` (migration 11) and found by it alone; reserved for a linked show too, holding everything but its videos (log 41).                                                                                                              | show dir, series bucket                       |
| **Unplaced** (updated)          | The `unplaced` hard **Problem**: one per **Show folder**, gathering every episode video in it that no rule can number, or a second file claiming a taken number. Its reason is the count (`3 episodes need numbers`), its row carries `seriesId` when the show is already held — the one field the Problem row gained, because _Resolve_ needs it and the row is all `ProblemRow` has — and its _Resolve_ opens the **Series Resolve** to make an **Episode link** per file. | unparsed, orphan episode, unknown episode     |

## Enrichment (new)

The one feature that goes online — its own initiative (`enrichment`, design
log 23), step 6 of the build order: a **Network group** in Settings, a **Sync**
over the library already imported, and a review of what it could not settle.
Movies and series both.

| Term                             | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Aliases to avoid                           |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **Network group** (new)          | The fifth **Settings group**, between Display and Storage: _The Movie Database (TMDB)_, its status pill, the **TMDB key** field with _Test connection_, and the _Sync metadata & posters_ row. `features/settings/NetworkSection/`.                                                                                                                                                                                                                                                      | Internet settings, TMDB settings           |
| **TMDB key** (new)               | The maintainer's TMDB credential — a v3 API key or a v4 Read Access Token, told apart by `tmdbAuth` — kept in `settings.tmdb-api-key` and stored **only after TMDB accepted it**: _Test connection_ is the save. **Connected** means one is stored and the field still holds it.                                                                                                                                                                                                         | API key (alone), token, password           |
| **Sync** (new)                   | One **Enrichment** pass from _Start sync_ (or _Fetch details_) to _Done_ — the verb on every surface: _Sync with TMDB_, _Sync metadata & posters_, _Sync again_. Say **Enrichment** for the feature, **Sync** for doing it once.                                                                                                                                                                                                                                                         | fetch (as a noun), refresh, update         |
| **Current enrichment run** (new) | The one **Sync** the server holds in memory — `GET /api/enrichment/current` — `running` then `review`, polled at 500 ms and re-attachable, the **Current run**'s shape. A start while one exists is `409`; _Stop_ drops it, keeping everything already written.                                                                                                                                                                                                                          | job, sync session                          |
| **Enrichment scope** (updated)   | Which titles a **Sync** covers: `missing` (every title without **Full details**; fills gaps only, never a **Field conflict**), `all` (every movie and series), `added` (**Just what was added**, log 54), `single` (one **Movie**, from its ⋯ menu). Chosen on the setup's scope cards.                                                                                                                                                                                                  | sync mode, target, filter                  |
| **Full details** (new)           | A **Movie** or **Series** with both a synopsis and a **Poster**. The Settings row's "N of M titles have full details"; every other title is what _Only what's missing_ syncs.                                                                                                                                                                                                                                                                                                            | complete, enriched, synced                 |
| **Enrichment field** (new)       | One of the ten chips under _Fields to fill_ — Synopsis, Poster, Backdrop, Runtime, Year, Genres, Director, Cast, Original title, TMDB score. A chip off is a column never written this **Sync**. A series' Director is its creator; an episode's Poster is its **Still**.                                                                                                                                                                                                                | column, attribute, metadata item           |
| **TMDB score** (new)             | TMDB's `vote_average`, 0–10, stored as `tmdb_score` beside the household **Rating** and never over it. Drawn since log 43, as the **TMDB rating**; a `0` (no votes) is stored as `NULL`.                                                                                                                                                                                                                                                                                                 | rating (for this), score, vote             |
| **Still** (new)                  | An **Episode**'s 16:9 picture — TMDB's, a **Frame still** or one picked in the series form, by its **Still source** — stored as `still_path` beside the episode and drawn in `EpisodeRow`'s thumbnail over the **Gradient fallback**.                                                                                                                                                                                                                                                    | thumbnail (for the file), screenshot       |
| **Candidate** (new)              | One TMDB search result offered for a title — the best three by **Match score** — with its id, title, year, genre, language, poster URL and score. The genre is the first of its `genre_ids` the **Genre pool** holds (_Science Fiction_ reads _Sci-Fi_; one the pool lacks is passed over), and the language is upper-cased, so the line reads `1982 · Sci-Fi · EN`. `decisionFace`, pure. Drawn in the `CandidatePicker`; its poster is the one image the app shows straight from TMDB. | result, suggestion, option                 |
| **Match score** (new)            | A **Candidate**'s _% match_: 70 for the title (**Title key** equal, else word overlap), 30 for the year (equal; 15 one off). `matchScore`, pure.                                                                                                                                                                                                                                                                                                                                         | confidence, similarity, relevance          |
| **Confident** (new)              | A title whose search returned exactly one **Candidate** with an equal **Title key** and an equal year when the rung that answered sent one — written during the run without a look, the **Match** rule's twin.                                                                                                                                                                                                                                                                           | auto-match, sure match                     |
| **Field conflict** (updated)     | A filled field TMDB answers differently — Synopsis, Year, Genres, Director or Cast only, compared trimmed and case-blind, lists as sets. Never raised in the `missing` **Enrichment scope**. Drawn as a _Yours / TMDB_ row, TMDB chosen by default. The Sync's only: the import's same-shaped thing is a **Sheet difference**.                                                                                                                                                           | diff, mismatch, clash                      |
| **Decision** (new)               | A **film** the **Current enrichment run** could not settle alone, listed under "need your decision": `ambiguous` (several **Candidates** — pick one), `missing` (none — search), `conflict` (**Field conflicts** — _Apply choices_ or _Keep all mine_). Every one has _Skip_, which is **Dismiss**. Only a film: the review's pick and apply write a **Movie**, so an unsettled **Series** is one warning line in the log and no Decision (see Flagged ambiguities).                     | Problem (the import's), pending row, issue |
| **Write target** (retired)       | **Retired** by log 58 for the **Layout fill** and the **Library sheet**. Was: A place a **Sync** saves to: _Your library_ (always), and two optional ones in each **Library folder** — its own **Metadata sheet** and a `poster.jpg` in each of its **Source folders** — each behind a per-folder write check and a dry-run log line, neither ever replacing a file. The two are not drawn when no Library folder is listed.                                                             | destination, output, export target         |
| **Metadata sheet** (retired)     | **Retired** by log 58 for the **Library sheet**. Was: `familyflix-metadata.csv` in a **Library folder**: the **Sheet writer**'s **Titles sheet** in CSV, the **Export columns**, that folder's films only, image cells blank — one per folder, written once, by the first **Sync** that finds it absent, so each folder carries a sheet the importer can read back with it.                                                                                                              | metadata file, sidecar, backup csv         |

## The Electron shell (new)

The desktop application around the app — its own initiative
(`electron-shell`, design log 24), step 7 of the build order: one window over
one server process, on one origin, with no internet required.

| Term                       | Definition                                                                                                                                                                                                                                                                                                       | Aliases to avoid                              |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **Desktop shell** (new)    | `electron/`: the main process that starts the **Server process**, opens the window, and stops both in order. Holds no library logic; `main.ts` wires events to units.                                                                                                                                            | wrapper, host app, Electron app (bare)        |
| **Server process** (new)   | The Express server running as Electron's `utilityProcess`, and the only process that touches SQLite or the disk. It runs the bundled server, `electron/dist/server.js`, in every **Shell mode** — the source `npm run dev:server` runs through tsx, bundled.                                                     | backend child, worker, sidecar                |
| **Shell handshake** (new)  | The three messages between the **Desktop shell** and the **Server process**: `ready {port}`, `fatal {message}`, `shutdown`. Typed in `src/types/shell.ts`; the server's half is `shell/shellHandshake/`, inert when there is no parent.                                                                          | IPC (for this), protocol, ping                |
| **Ordered shutdown** (new) | What `shutdown` (or a signal) runs: cancel the **Current run** and the **Current enrichment run**, drop open connections (a playing film holds one), close the listener, close the database. The shell kills the process if it takes over 5 s.                                                                   | graceful exit, teardown                       |
| **One origin** (new)       | The window loads the **Server process**'s own `http://127.0.0.1:<port>/`, which serves the built renderer beside `/api`. So every relative call, media source and `BrowserRouter` route works unchanged, and there is no CORS. Under `electron:dev` the window loads Vite instead, which proxies `/api`.         | API base URL, same-host                       |
| **Shell port** (new)       | `41720`, the installed app's fixed loopback port, fixed because `localStorage` belongs to an origin and an origin includes its port. Taken, the server falls back to an ephemeral port for that launch only.                                                                                                     | app port, default port                        |
| **Loopback guard** (new)   | `server/src/routes/loopbackGuard/`: the middleware mounted first, standalone included, answering `403` to a request whose `Host` is not a **Trusted host**, or whose `Origin` is present and foreign. It stops a web page in the family's browser from writing to the library.                                   | CORS (for this), firewall, auth               |
| **Trusted host** (new)     | A `Host` the **Loopback guard** accepts: `127.0.0.1:<bound>`, `localhost:<bound>`, and `FAMILYFLIX_TRUSTED_HOSTS` (default `localhost:4200`, Vite's; empty when installed).                                                                                                                                      | allowed origin, whitelist                     |
| **Installed app** (new)    | The packaged FamilyFlix: data under `%APPDATA%\FamilyFlix\`, no menu bar, a **Shell log**, the **Shell port**. What the family runs.                                                                                                                                                                             | prod, release build                           |
| **Unpackaged run** (new)   | `electron:dev` or `electron:start` from the repo: the repo's own library files, `userData` under `FamilyFlix (dev)`, the default menu, and DevTools under `electron:dev`. `electron:start` is the **Installed app**'s shape without the installer.                                                               | dev mode (alone), local build                 |
| **Shell mode** (new)       | Which of the three shapes a run is — `dev` (`electron:dev`), `start` (`electron:start`) or `installed` (the **Installed app**) — read once by `electron/shellMode/` from `app.isPackaged` and `FAMILYFLIX_SHELL_PROD`, and handed to every unit that asks. A packaged run is `installed` whatever the flag says. | prod flag, environment, isPackaged (for this) |
| **Shell log** (new)        | `logs\familyflix.log` in the **Installed app**: main's and the server's output tagged `[main]` / `[server]`, rolled to `familyflix.old.log` past 5 MB at startup. An **Unpackaged run** prints the same lines to the terminal.                                                                                   | app log, debug log                            |
| **Wordmark** (updated)     | The prototype's brand: _Family_ in `--color-text`, _Flix_ in `--color-accent`, Source Serif 4 at 700. The `Wordmark` primitive, sized by its parent's `font-size`, drawn by the library header, the About card and the **Default poster**.                                                                       | logo, brand name                              |
| **App mark** (new)         | The square icon derived from the **Wordmark**: its two initials in its two colours on `--color-bg`. `docs/handoff/brand/familyflix-mark.svg`, a prototype amendment, rendered to `icon.ico` (window, taskbar, `.exe`) and the favicon.                                                                           | app icon (loosely), logo, favicon             |

## Desktop packaging (new)

The Windows installer: its own initiative (`desktop-packaging`, design log 25),
step 8 of the build order. It turns the repo into `FamilyFlix-Setup-<v>.exe`;
only `--publish`, the release workflow's flag, uploads it to the **Release
feed**, which is Software update's.

| Term                            | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Aliases to avoid                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **Installer** (new)             | `FamilyFlix-Setup-<version>.exe`: the one-click, per-user NSIS setup `npm run electron:package` writes to `release/`. It installs to `%LOCALAPPDATA%\Programs\@familyflixsource\` (NSIS names it from the package name, `@familyflix/source`) with no UAC and creates a desktop and a Start-menu shortcut.                                                                                                                                                                                               | setup (bare), MSI, package (for the file)  |
| **Packaged layout** (new)       | What the **Installer** puts down: `FamilyFlix.exe`, `resources\app.asar` (the two bundles, `package.json` and the icon, with no `node_modules`), and beside it `resources\renderer\`, `resources\ffmpeg\` and `resources\native\`. `resourcespp-update.yml` names the **Release feed** the `publish` block declares (issue #239).                                                                                                                                                                        | install dir, app folder, bundle            |
| **Shell paths** (new)           | `electron/shellPaths/`: pure, the **Shell mode** plus `appPath`, `resourcesPath` and `userData` → where the icon, the server bundle, the renderer, the SQLite binding, FFmpeg, the server's working directory, `mediaRoot` (log 35), the **Managed media directory**, and `database` and `componentSlot`, the library's database and the **Component slot** (issue 293), are. It replaces `process.cwd()` in main, and `serverLaunch(mode, paths)` reads its data paths off it rather than joining them. | cwd, app root (alone), paths config        |
| **Electron-ABI binding** (new)  | `better_sqlite3.node` built for Electron's Node, fetched by `electron:native` into `electron/.native/` and shipped as `resources\native\`. Every **Shell mode** points `FAMILYFLIX_SQLITE_BINDING` at it, and the repo's own binding is never rebuilt.                                                                                                                                                                                                                                                   | rebuilt module, native module (bare)       |
| **FFmpeg pin** (new)            | `electron/packaging/ffmpegPin.json`, `{ version, url, sha256 }`: the one GPL build with `libx264` the **Installer** carries as the **Default component**. `electron:ffmpeg` refuses a download whose digest differs.                                                                                                                                                                                                                                                                                     | ffmpeg version, latest ffmpeg              |
| **Package smoke** (new)         | The manual proof of an **Installer** in Windows Sandbox, a clean user with no Node and no FFmpeg: the mark on every surface, an `.mkv` played, the fuses holding, and the library surviving an uninstall and a reinstall. Written down as `docs/release-checklist.md`, which every release is ticked against and a failed step blocks.                                                                                                                                                                   | QA, manual test (bare), install test       |
| **Installed app** (updated)     | The packaged FamilyFlix, running from the **Packaged layout**: data under `%APPDATA%\FamilyFlix\` (which uninstall never touches), no menu bar, a **Shell log**, the **Shell port**, and the **FFmpeg pin**'s build as its **Default component**. What the family runs.                                                                                                                                                                                                                                  | prod, release build                        |
| **App mark** (updated)          | The square icon derived from the **Wordmark**, rendered once to `electron/assets/icon.ico`. That file is the exe's, the window's, the taskbar's, the **Installer**'s, the uninstaller's, the shortcuts' and Settings → Apps' icon, and the favicon.                                                                                                                                                                                                                                                      | app icon (loosely), logo, favicon          |
| **App version** (updated)       | `__APP_VERSION__`, `package.json`'s version, `0.1.0` from packaging on. The **Installer**'s file name, the exe's file version and the About card all read that one field.                                                                                                                                                                                                                                                                                                                                | build number, release, semver              |
| **Default component** (updated) | The component `ffmpegBinary(env)` resolves when nothing is uploaded: the **FFmpeg pin**'s build in `resources\ffmpeg\` in the **Installed app**, `PATH`'s in an **Unpackaged run**. It is not removable, and its pill says **Default**.                                                                                                                                                                                                                                                                  | bundled, built-in component, system ffmpeg |

## The Codecs page (new)

Its own initiative (`codecs-page`, design log 26), step 10 of the build order.
The **Codec report** moves off the **Settings hub** onto a Settings sub-page.
Nothing on the server or in the types changes.

| Term                     | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Aliases to avoid                              |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **Codecs page** (new)    | `/settings/codecs`, `pages/CodecsPage`: `MaintainerLayout` at 780px around `CodecManager`, which draws the maintainer header (Back, _Codecs_, the lede) over two **Settings groups**, _Playback component_ then _Formats_. Its **Landing** is the **Settings hub**. The first nested Settings route.                                                                                                                                                                                                                                                             | codec overview, codec settings, codecs screen |
| **Codecs row** (new)     | The row in the Playback **Section card** that opens the **Codecs page**: the microchip tile, _Codecs_, the **Codec summary** as its line (blank until the read lands), and a chevron, drawn through the **Navigation row**, as the _Sync metadata & posters_ row is, at the prototype's own `4px 4px 0` — first in its card. Where the **Codec report** used to sit.                                                                                                                                                                                             | codecs link, codec accordion, codec entry     |
| **Navigation row** (new) | A **Settings group**'s bare button row that pushes a destination: a glyph in the accent tile, the label, a line under it, and a chevron — `NavigationRow`, placed by its caller through `styled(NavigationRow)`, `LoadMessage`'s precedent, at its own prototype's vertical padding. Two instances: the **Codecs row** and the Network group's _Sync metadata & posters_ row. Not an **Action row**: an Action row sits on a card, its glyph a character, its press handed to it; a Navigation row is bare, its glyph a node, and it pushes its own destination. | settings link, link row                       |
| **Formats group** (new)  | The **Codecs page**'s second **Settings group**: the **Codec summary** over the codec rows, in **Format catalogue** order. The summary heads the group it counts.                                                                                                                                                                                                                                                                                                                                                                                                | codec list (alone), supported formats         |

## Ultrawide margins (new)

Its own initiative (`ultrawide-margins`, design log 27), step 11 of the build
order. It adds one household preference that caps how wide every screen except
the player is drawn.

| Term                        | Definition                                                                                                                                                                                                                                                                                       | Aliases to avoid                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| **Ultrawide margins** (new) | The household's on/off preference (`settings.ultrawide-margins`, `Settings.ultrawideMargins`, default off) that puts every screen but the player inside the **Content frame**. Written by a **Single-signal write**, `POST /api/settings/ultrawide-margins { value: boolean }`.                  | wide mode, letterbox, side margins, padding toggle |
| **Content frame** (new)     | The centred region every route but the player renders in. `ContentFrame` in `App/`: `max-width` at the **Content measure** and `margin: 0 auto` while **Ultrawide margins** is on, and nothing while it is off. The whole screen goes inside it, header and backdrop included. Not **Chrome**.   | frame (bare), container, wrapper, viewport         |
| **Content measure** (new)   | The **Content frame**'s cap, 1920px, spelled once as `layout.contentMeasure` in `tokens/layout.ts`. On any narrower window the frame is inert, which is why a laptop looks the same with the preference on.                                                                                      | max width, breakpoint, page width                  |
| **Page measure** (new)      | The one width every column screen's column is held to, 880px, spelled once as `layout.pageMeasure`: Settings and its sub-pages, Import, the **Movie form**, the Enrichment flow and the **Season page**. One width, so moving between them never moves the content.                              | column width, form width, 760/780                  |
| **Back button** (new)       | The one Back on every screen but the player (`components/BackButton/`): a 44px glass circle pinned at `s4` down and `s6` in, in the **Content frame**'s top-left corner — the frame holds what a screen pins — so it is the same pixel on every screen. Its press is the screen's **Back rule**. | back pill, back circle, back arrow                 |
| **Page header** (new)       | The header every column screen opens with (`components/PageHeader/`): the **Back button**, an optional eyebrow, the serif heading on Back's line at the column's edge, the screen's own controls at the row's end, and the lede under them. Written once, so no two screens draw it apart.       | header row, maintainer header                      |
| **Display group** (updated) | The sixth **Settings group**, between Playback and Network: one **Section card** holding the _Ultrawide margins_ row and its `Toggle`, since log 43 _Fill in ratings from TMDB_, and since log 49 _Start on_ with its **Pill tabs** for the **Start tab**. `features/settings/DisplaySection/`.  | Appearance, Layout settings                        |

## Default poster (new)

Its own initiative (`default-poster`, design log 28), step 12 of the build
order. It brands the face a title without a **Poster** draws, and puts the
**Poster** on the **Continue card**.

| Term                     | Definition                                                                                                                                                                                                                                                                                                                   | Aliases to avoid                                             |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Default poster** (new) | What a poster surface draws for a title with no **Poster**: its own **Gradient fallback** with the **Wordmark** centred in it, scaled to the tile, plus the caption the surface already draws. `Artwork` with `poster` and no url. Drawn, never a file: `poster_path` stays `NULL` and it is never exported or written back. | placeholder poster, empty tile, blank poster, fallback image |
| **Poster surface** (new) | A place a title's **Poster** is shown — the **Poster card**, the movie and series detail poster frames, and the **Continue card**. The only places the **Default poster** appears; a **Backdrop**, a **Season card**, an episode thumbnail and a **Candidate** are not poster surfaces.                                      | poster slot, art slot                                        |

## Adding a series (new)

Its own initiative (`add-series`, design log 29), step 13 of the build order.
The **Movie form** learns a second **Form kind**, and its **Save gate** becomes
"a video" for both.

| Term                       | Definition                                                                                                                                                                                                                                                                                                                                                              | Aliases to avoid                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **Form kind** (new)        | What an add on the **Movie form** creates — `movie` or `series` (`FormKind`), held in `?kind=series` and omitted at `movie`. Only the add with no **Form context** has one; the edit and the import are movie-only.                                                                                                                                                     | mode, type, form type, add mode                    |
| **Kind tabs** (new)        | The _Movie_ / _Series_ **Pill tabs** at the end of the **Movie form**'s header row, writing the **Form kind** as a `replace`. Drawn only when the form has a kind to switch. A switch keeps every field and each kind's files; Save sends the active kind's.                                                                                                            | toggle, switch, kind toggle, mode switch           |
| **Pill tabs** (new)        | The molecule both tab sets are drawn with — `components/PillTabs/`: two or more `aria-pressed` **Controls** in a labelled group on the prototype's pill track. Presentational; the caller decides what a press writes.                                                                                                                                                  | segmented control, toggle, tab bar, switcher       |
| **Episode file row** (new) | One episode-to-be on the series kind of the **Movie form** — `components/EpisodeFileRow/`: the season and episode number fields, the episode title, a ✕, the filename in mono, and the row's own **Subtitle rows**. Born from one picked video. Not the **Season page**'s **Episode row**.                                                                              | episode row, episode slot, episode item, track row |
| **Episode list** (new)     | The series kind's ordered **Episode file rows** — `useEpisodeList`, filled by _＋ Add episode files_ in **Episode tag** order and never re-sorted while typed in. The numbers on the rows, not their order, are what is stored.                                                                                                                                         | episodes, season list, file list                   |
| **Title guess** (updated)  | The title a **Movie form** fills an empty title with from the first video picked — `titleFromFilename`: the extension, the year and the quality tags dropped, and for an episode the text before the **Episode tag** — or from a **Show folder read**, the importer's rule on the folder's name (log 48). A prefill, never a write; a typed title is never overwritten. | auto-title, derived title, default title           |
| **Year span** (new)        | A **Series**' first and last year read off one piece of text — `2019`, `2019–2023`, `2021–` — by `yearSpan`, the one reader the **Sheet** and the **Movie form** share. A lone year is a finished run.                                                                                                                                                                  | year range field, years, end year field            |

## Library folders (new)

Its own initiative (`library-folders`, design log 30), step 14 of the build
order. The family's movies and series live in several top folders; the app
remembers them, scans them without a spreadsheet, and a **Sync** fills in the
rest.

| Term                               | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Aliases to avoid                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **Library folder** (updated)       | One of the family's top folders holding movies and series, remembered in `library_folders` by its absolute path — **not owned by the app**, never served from, never overlapping another. A source the app copies from and — for a **Linked video** — a place it plays from, read-only (log 41) — written into by nothing but a **Write target** and an **Export**, and taken from by nothing at all: everything in it is an **Original** (log 52; log 47's Recycle Bin is retired). Never the **Managed media directory**, nor inside or around it (the **Media directory refusal**); removing one keeps its titles, and is refused while a **Linked video** plays from it. Replaces **Library root**. | library root, root, media folder, source, linked folder, watch folder  |
| **Folder scan** (updated)          | The importer's second start — `Importer.scan(folders, enrich, mode)`, `ImportRun.source: 'folders'` — walking the reachable **Library folders** its **Scan scope** names (log 54) with no **Sheet**, each new title named off its folder (`titleGuess`, `yearInName`) and copied in. Raises no `no-row` or `missing-meta`. Shown on `/import` under _Scan library folders_.                                                                                                                                                                                                                                                                                                                             | rescan, refresh, sync (that is TMDB's), sheetless import, library scan |
| **Library folders page** (updated) | `/settings/folders`, `pages/LibraryFoldersPage`: `MaintainerLayout` at 780 around `LibraryFolders` — the _Folders_ card of **Folder rows** and the add row (a typed path, and _Browse…_ when the **Folder bridge** exists), then the _Scan_ card with the accepted shapes, the TMDB box, **Scan new folders** and **Scan all folders** (log 54). Its **Landing** is the **Settings hub**.                                                                                                                                                                                                                                                                                                               | folder settings, sources page, folder manager                          |
| **Folder row** (new)               | One **Library folder** on its page — `features/library-sync/FolderRow/`: the folder tile, the path in mono, _N titles_ or _Can't be reached right now_, and the ✕ that removes the folder, never its titles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | folder item, source row, path row                                      |
| **Folder bridge** (updated)        | `window.familyflix.folders` — the preload's second member: `pick()` over Electron's `showOpenDialog` with several folders allowed, answering absolute paths (`[]` when cancelled), for the **Library folders page**; and `pickOne()` (log 31), one folder or `null`, for the **Export destination** and since log 48 the **Show folder pick**; `pathOf(file)` (log 48), the **Path bridge**; and `openMedia()` (log 35), no argument, for **Open folder**. Read only through `folderBridge()` in `src/api/` (graduated in log 35), `null` in a browser, where neither _Browse…_ nor _Open folder_ is drawn.                                                                                             | native picker, folder dialog API, file system access                   |
| **Unreachable** (new)              | A listed **Library folder** whose path is not a readable directory right now — an unplugged drive, most often. Kept on the list, drawn so on its **Folder row**, and skipped by a **Folder scan** and a **Sync** with a warning line.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | missing, offline, broken folder                                        |

## Export options (new)

Its own initiative (`export-options`, design log 31), step 15 of the build
order. The **Export** learns where it is written and what travels with it:
a dated **Export folder** at a chosen **Export destination**, films and series
with every overview field, and their art as files beside the sheet.

| Term                         | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Aliases to avoid                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Export folder** (new)      | The folder an **Export** creates in its **Export destination**, named by the **Export name** and created exclusively — never written into or over anything that exists: the **Export file**, and one folder per title, named as the collection names it — `Heat (1995)`, `Severance (2022–)` — not a **Movie folder**'s slug, holding its `poster`, `backdrop`, `stills\` and, when chosen, its subtitles. Always a folder, whatever the **Include toggles** say. | export bundle, backup folder, archive, zip                                 |
| **Export name** (new)        | What the **Export folder** and the sheet inside it are called: whatever the maintainer types in the **Folder name field**, by default `familyflix-collection_DD-MM-YYYY` in the server's local date — `backupName(now)`, the **Export summary**'s `defaultName`. Refused by a **Name refusal**, never stripped or trimmed; a name already taken is numbered as Chromium numbers a download, `… (1)`.                                                              | filename, export title, timestamp                                          |
| **Export destination** (new) | The absolute, writable folder an **Export folder** is created in — `readableFolder` and `writableFolder` its checks, each refusal worded by the route — by default the first reachable **Library folder**, else the user's Downloads; typed under _Save to_, or picked with _Browse…_ over the **Folder bridge**'s `pickOne()`. Not remembered between opens.                                                                                                     | save location, output path, target folder, write target (that is a Sync's) |
| **Titles sheet** (retired)   | **Retired** by log 58 for the one sheet under the **Sheet columns**. Was: The first table of an **Export file**: one row per **Movie** and **Series**, A–Z by title, under the **Export columns**. First so the **Sheet reader**'s _first worksheet_ rule reads it and nothing else.                                                                                                                                                                              | main sheet, library sheet, movies tab                                      |
| **Episodes sheet** (retired) | **Retired** by log 58 for the one sheet under the **Sheet columns**. Was: The second table of an **Export file**: one row per **Episode**, by series A–Z, season, number — Series, Season, Episode, Title, Air date, Runtime, Status, Subtitles, Still. The `Episodes` worksheet in `xlsx`, `…-episodes.csv` in CSV. Never read back by **Bulk import**.                                                                                                          | episode tab, seasons sheet                                                 |
| **Include toggles** (new)    | The **Export dialog**'s two **Toggles** under _Include_: _Images_ (posters, backdrops and **Stills**; on) and _Subtitles_ (the subtitle files; off). They choose which files travel into the **Export folder**, never which columns are written — a path cell is blank when its file did not travel. Video never travels (🧭 **Back up the library**).                                                                                                            | export options, checkboxes, file picker                                    |

## The third chain (new)

Design log 32: steps 16–23, six problems found using v0.3.0. Terms defined
here are planned (🔜) until their step ships.

| Term                            | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Aliases to avoid                                    |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **Episode link** (updated)      | An **Episode**'s numbers typed by hand in front of a file the reader could not number — `S[01] E[01]  eps1.0_hellofriend.mov` on an **Episode file row** — so the numbers become the episode's identity while the file keeps its name. Nothing on disk is renamed. Made in a **Series Resolve**, and redrawn for editing in the **Series edit job** (log 38). Not the **Link** **Import mode**: always say **Episode link** in full (log 41).                                                                                                            | rename, relabel, mapping, alias                     |
| **Source file** (updated)       | An **Episode**'s video path relative to its series' **Source folder**, with forward slashes (`episodes.source_file`, migration 8). Written by a sheet import, a **Folder scan** and a **Series Resolve**. `null` for a picked file and for episodes imported before migration 8. A scan treats a video whose Source file is held as **Already in library**, before checking the **Episode tag** (log 38 Q17).                                                                                                                                            | original filename, source path                      |
| **Episode word** (updated)      | The third **Episode tag** shape: `Episode 12`, `Ep 12`, `Ep.12`, `E12`, and the Dutch `Aflevering 12`, `Afl. 12` (log 51). It gives an episode number only, and is read only where the season is already known: in a **Season folder**, or at a **Show folder**'s root as season 1. It never makes a folder a show.                                                                                                                                                                                                                                      | bare episode, episode-only tag                      |
| **Numbering guess** (new)       | The prefill of an **Unplaced** Problem's rows in the **Movie form**: the season from the folder, the episode from the **Episode word**, else the next free number in name order. Always editable.                                                                                                                                                                                                                                                                                                                                                        | auto-number, suggestion                             |
| **Backdrop veil** (updated)     | The **Detail backdrop**'s top layer, replacing the old scrim: a darkening gradient — `bg` at `.65` at the top, `.85` at 50%, solid `bg` at the bottom — over an `accentSoft` wash, one background in two layers so it follows `createTheme(accent)`. One veil for the movie page and the series page alike.                                                                                                                                                                                                                                              | overlay, filter, scrim (the old one), tint          |
| **Detail backdrop** (new)       | The molecule both detail pages, and the **Season page** with its series' art, draw behind their content (`components/DetailBackdrop/`): the **Backdrop** over its **Gradient fallback**, under the **Backdrop veil**, a full viewport tall and pinned to the top of the page's scroller while the content scrolls over it — sticky, so it stays inside the **Content frame**.                                                                                                                                                                            | hero, art area, backdrop (for the molecule)         |
| **Factory reset** (updated)     | Erasing everything FamilyFlix made (log 37): every database row but the **Genre pool**, kept as migration #1 seeded it, in one transaction (`db/resetDatabase`); then the **Managed media directory**'s contents, best-effort, the directory kept (`Media.emptyRoot`); then an uploaded **Playback component**. **Library folders** on disk, **Export folders**, the **Shell log** and the device's `localStorage` stay. `POST /api/reset` → `204`, `409` while an import or a **Sync** is running; a run in review is let go. Ends on a **Fresh home**. | wipe, clear all, delete library, uninstall          |
| **Reset dialog** (updated)      | The **Factory reset**'s warning, opened by the Storage card's _Reset…_ (`features/settings/ResetDialog/`): _Erase everything?_, _This can't be undone._, the _What goes_ and _What stays_ lists, a refusal's sentence when the route gave one, then _Erase everything_ (danger) / _Cancel_. The **Delete dialog**'s order, and `Modal`'s focus on the card, so a stray Enter does nothing (log 37 Q6). Since log 53 it is **Locked** from the press and, once **Shown**, the **Dialog loader** reads _Erasing everything_.                               | confirm modal, are-you-sure                         |
| **Edit a series** (updated)     | Folded into **Title editing** (log 38). Its screen is the **Series edit job**, opened from the **Series edit menu**.                                                                                                                                                                                                                                                                                                                                                                                                                                     | series settings, manage episodes                    |
| **Delete a series** (updated)   | Folded into **Title editing** (log 38). The **Series edit menu**'s Danger row opens `DeleteSeriesDialog`, which sends `DELETE /api/series/:id` → `204`/`404`. `Media.removeSeriesFolder` then cleans up best-effort, and `useGoBack` lands on the Series tab.                                                                                                                                                                                                                                                                                            | remove show                                         |
| **Single-title Sync** (updated) | A **Sync** in the `single` **Enrichment scope** over one **Title**: a film from its ⋯ menu (`/enrich?movie=<id>`, `movieId`), or a series from its own (`/enrich?series=<id>`, `seriesId`, log 38 Q7). The run carries exactly one of the two, and the flow re-attaches only to a `single` run for that same title. Start's `409` over another title's run raises the **Busy notice**.                                                                                                                                                                   | movie sync, one-off fetch                           |
| **Waiting run** (new)           | A **Current enrichment run** in `review` that a **Single-title Sync**'s setup did not re-attach to: a library Sync, or another film's. Held apart from the run and never drawn as one; Start lets it go, and the **Let-go line** says so while the run still has **Decisions**.                                                                                                                                                                                                                                                                          | stale run, pending sync, other run                  |
| **Let-go line** (new)           | The one line under a **Single-title Sync**'s Start while a **Waiting run** has **Decisions**: _Starting lets go of the library sync waiting for review._, or _…another movie's sync…_ when the Waiting run is another film's. Worded by `letGoLine`, drawn in the source note's style.                                                                                                                                                                                                                                                                   | warning, stop notice                                |
| **Open folder** (new)           | The Storage card's `secondary` `sm` button beside the **Managed media directory**'s path (log 35): the **Folder bridge**'s `openMedia()`, which takes no argument, and main makes and opens **Shell paths**' `mediaRoot` in Explorer through `electron/openMediaFolder/`. A failure is a **Shell log** line, never a notice. It is not drawn in a browser.                                                                                                                                                                                               | reveal, show in Explorer, browse (that is a picker) |
| **Busy notice** (new)           | _A sync is already running._, the `warning` snackbar a **Single-title Sync**'s Start raises when its `409` comes from a run that is not the film's. The setup and its choices stay as they were.                                                                                                                                                                                                                                                                                                                                                         | error, conflict toast                               |
| **Folder name field** (new)     | The **Export dialog**'s _Folder name_ section (log 36): a mono `TextField` under its heading, the **Export summary**'s title count at the heading's right, holding the **Export name** asked for. Prefilled from the summary's `defaultName` (was `folderName`) and never overwritten once edited, _Save to_'s rule. The server numbers it if taken; it is never stripped.                                                                                                                                                                               | name row (retired), filename field, title           |
| **Name refusal** (new)          | One of five reasons `backupNameRefusal` refuses an **Export name**: `unnamed`, `too-long` (over 200), `bad-character`, `bad-ending` (a trailing space or dot) or `reserved` (`CON`, `NUL`, `COM1`…). `400 { error, field: 'name' }`, drawn under the **Folder name field**. Checked after the **Export destination**.                                                                                                                                                                                                                                    | invalid name, sanitised name, validation error      |

## Title editing (new)

Design log 38: step 21, which folds log 32's steps 21–23 into one initiative,
`title-editing`. Planned (🔜) until it ships.

| Term                        | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                               | Aliases to avoid                                                                                                                                                           |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **Title** (new)             | A film or a series: the one word for either, the enrichment code's `type Title`.                                                                                                                                                                                                                                                                                                                                                                         | item, entry, media                                                                                                                                                         |
| **Title editing** (new)     | Step 21 (log 38): fixing, re-fetching, numbering and removing a **Title** in the app, for both kinds. It covers **Episode links**, the **Series edit job**, **Delete a series**, series **Decisions**, the **Title fix** and the **Found-file choice**.                                                                                                                                                                                                  | episode links (as the whole), series management                                                                                                                            |
| **Title parity** (new)      | The rule that whatever can be done to a film can be done to a series, and the reverse. It applies to three surfaces: the ⋯ menu, the **Sync** review's **Decisions** and the import _Resolve_. It means the same actions, not the same fields.                                                                                                                                                                                                           | feature parity, symmetry                                                                                                                                                   |
| **Title fix** (new)         | A review pick from a `missing` or `ambiguous` **Decision** that writes the picked **Candidate**'s title as the **Title**'s own title, plus its year when ours is blank. A Confident match and a `conflict` row never change the title.                                                                                                                                                                                                                   | rename on match, TMDB title                                                                                                                                                |
| **Title reference** (new)   | `{ kind: 'movie' \| 'series'; id }`, a shared type in `types/enrichment.ts`, both build targets: what `createEnrichment` holds each **Decision** against on the server, so `search`, `pick` and `apply` work for both kinds, and the one title the Enrichment flow reads off `?movie=` / `?series=` on the client. It is never on the wire: `Decision` carries no kind, and `StartEnrichment` names a `movieId` or a `seriesId`.                         | 'series'; id }`: what `createEnrichment`holds each **Decision** against on the server, so`search`, `pick`and`apply`work for both kinds. It is never on the wire`Decision`. | decided movie, title id |
| **Match unlink** (new)      | Clearing a **Title**'s `tmdb_id` when a form save changes its title or year, so the next **Single-title Sync** searches again instead of re-fetching a wrong match. The fields the match filled stay.                                                                                                                                                                                                                                                    | reset match, unlink TMDB                                                                                                                                                   |
| **Series edit menu** (new)  | The ⋯ menu on the **Series page** (`features/series/SeriesEditMenu/`): the **Edit menu**'s three items for a series, _Edit details_, _Fetch from TMDB_ and the **Danger row** _Delete series_. It is not on the **Season page**.                                                                                                                                                                                                                         | series kebab, overflow menu                                                                                                                                                |
| **Series edit job** (new)   | The **Movie form**'s fifth job, `/edit?series=<id>`, which lands on the series page. It draws the shared fields, the poster, one **Episode file row** per held episode (numbers, title, subtitles, ✕) and _＋ Add episode files_. It saves through `PATCH /api/series/:id`, atomically: an `episode` field with an `id` is a held episode, one without is new, and a held id left out is removed. A renumbered episode keeps its id and its watch state. | series edit, Edit a series (as the job)                                                                                                                                    |
| **Two-pass renumber** (new) | How the **Series edit job** writes new numbers under `UNIQUE (series_id, season_number, episode_number)`, in one transaction: every renumbered episode moves to a negative placeholder first, then to its new number.                                                                                                                                                                                                                                    | swap, renumber                                                                                                                                                             |
| **Series Resolve** (new)    | The **Movie form**'s series kind in import context, `/edit?kind=series&problem=<id>`, plus `?series=<id>` when the show is already held. It draws one **Episode file row** per **Unplaced** video, prefilled by the **Numbering guess**. It saves through the one resolve route with the series body, and records each **Source file**.                                                                                                                  | episode resolve, link episodes                                                                                                                                             |
| **Found-file choice** (new) | The film form's video **File slot** in import context when the **Problem detail**'s `files.videos` holds more than one video. The folder's videos are offered as options, with the first preselected and the picker kept beside them. A `no-video` Problem for two videos reads _Two videos. Pick the film._                                                                                                                                             | video picker, file chooser                                                                                                                                                 |

## Season posters (new)

Design log 39: the build order's 🔜 **Season posters**, initiative
`season-posters`. It reopens log 22's ruling that "offline has no source".
Planned (🔜) until it ships.

| Term                    | Definition                                                                                                                                                                                                                                                           | Aliases to avoid                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **Season poster** (new) | A **Season**'s own portrait art from TMDB, stored as `S02-poster.jpg` in the **Series folder** and recorded as one `season_posters` row (`series_id`, `season_number`, `poster_path`), drawn on the **Season card** over the **Gradient fallback**.                  | season art, season cover, season thumbnail |
| **Season plan** (new)   | What `planSeason` answers for one **Season** in a **Sync**: the TMDB image path of the **Season poster** wanted, or `null`: wanted only under the Poster chip, only when none is held, never replaced, never a **Decision** — modelled on the TMDB **Still**'s rule. | season fill, season enrichment             |

## Import review (new)

Design log 40: step 23, initiative `import-review`. _Import from spreadsheet_
becomes one import over the **Library folders** and a **Sheet**, its review
settling rows in place the way a **Sync**'s does. Shipped (✅); its refactor
(issue 336) named the **Review outcome**.

| Term                       | Definition                                                                                                                                                                                                                                                                                                                                      | Aliases to avoid                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Import review** (new)    | Step 23's name: the sheet run over every listed **Library folder**, ending in a **Review step** whose rows are settled on the row where no form is needed. The brief's "adjustments" are its rows, every **Problem** kind included.                                                                                                             | adjustment review, sheet sync                     |
| **Sheet fill** (new)       | A field a held title leaves empty and its **Sheet row** fills, written during the run and logged `✓ Updated`. Watched is fill-only: a row reading _Watched_ marks an unwatched film or a held unwatched episode, never unmarks one (`marksWatched`). The TMDB id, TMDB rating and Runtime only ever fill, never differ (`FILL_ONLY_FIELDS`).    | sheet update, backfill                            |
| **Sheet difference** (new) | One field a held title and its **Sheet row** both fill, differently — Synopsis, Year, Genres, Director (_Created by_), Cast or Rating, compared trimmed, case-blind, lists as sets. Drawn as a _Yours / Spreadsheet_ row, the sheet chosen by default.                                                                                          | conflict, field conflict (the Sync's), adjustment |
| **`differs`** (new)        | The soft **Problem** kind carrying a held title's **Sheet differences**: _Apply choices_ writes the chosen sides, _Keep all mine_ is **Dismiss**. Raised again by the next run while the sheet still differs.                                                                                                                                   | conflict, sheet-conflict                          |
| **Candidate folder** (new) | One **Source folder** an `ambiguous` row weighed — its name, path and video count — on the snapshot for the **Folder picker**.                                                                                                                                                                                                                  | candidate (the Sync's TMDB result), option        |
| **Folder picker** (new)    | The `ambiguous` row's face: one card per **Candidate folder**; a press imports the row from it, or turns it into that folder's `no-video` **Problem** when the folder holds no video or several.                                                                                                                                                | candidate picker (the Sync's), folder chooser     |
| **Review outcome** (new)   | What a press on a review row that imports a folder answers — the **Folder picker**'s and _Import as_'s alike, an outcome value, never a throw: `imported`, the row off; `redrawn`, the row turned into the folder's `no-video` or the `failed` its copy filed, in its place; `not-found`; or `refused`, in a sentence. `ReviewOutcome` in code. | result, pick result                               |

## Link or copy (new)

Design log 41: step 24, initiative `link-or-copy`. An import links a title's
video where it lies in a **Library folder** instead of copying it, by default.
Shipped (✅); its refactor (issue 348) gave every add its **Media folder** by
name and made the playback read's three answers values on both sides.

| Term                       | Definition                                                                                                                                                                                                                                                                                                                                                                                                              | Aliases to avoid                      |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Import mode** (updated)  | How a run or a **Movie form** add places a found video: **Link** or **Copy**, `ImportMode` (`IMPORT_MODES`). Chosen by `ImportModeChoice` (in `components/` since log 48) on both import starts and the form's add, **Link** on every visit — disabled for a file under no **Library folder** — carried as `ImportRun.mode` or the add's `mode` field.                                                                  | storage mode, file mode, copy setting |
| **Link** (new)             | The **Import mode** that records a video where it lies in its **Library folder** — no bytes copied — while the title's art and subtitles are still copied into its **Movie folder** or **Series folder**. The default.                                                                                                                                                                                                  | reference, shortcut, symlink, unlink  |
| **Copy** (new)             | The **Import mode** that copies a video into the **Managed media directory** by **Copy-in**: the **Managed copy**, every title's before log 41 and every **Movie form** file's still. Plays with the drive unplugged.                                                                                                                                                                                                   | import, duplicate                     |
| **Linked video** (updated) | A film's or an episode's video with `video_folder_id` set (migration 12): its `video_path` relative to that **Library folder**, never absolute, opened through `linkedVideoPath` — video kinds only, then `mediaFilePath`'s containment. An **Original**: a **Delete** removes only its link and records it as a **Left-out video** (logs 51, 52).                                                                      | external file, source video           |
| **StoredVideo** (new)      | `{ videoPath, videoFolderId }`, the address of a **Playable**'s video, managed or linked — in `src/types`, extended by `Movie` and `Episode`; what `Playback.videoFile` takes, answering a **VideoFile**.                                                                                                                                                                                                               | video ref, video location             |
| **VideoFile** (new)        | What `Playback.videoFile` answers: `file`, `missing` (the `404` it always was) or `unreachable` — a **Linked video** whose **Library folder** can't be read, answered `503` and drawn as the player's `unreachable` notice, _Can’t reach this film’s folder_.                                                                                                                                                           | offline, disconnected                 |
| **Media folder** (updated) | `media_folder` (migration 11) on `movies` and `series`: the path of a title's **Movie folder** or **Series folder** relative to the **Managed media directory**, backfilled, read by `storage.mediaFolderOf` — the one way `Media` finds a title's folder. Named by whoever reserved it, on every add and, since log 51's follow-up, every edit that reserves one (`MoviePatch.mediaFolder`, `SeriesEdit.mediaFolder`). | title folder, managed folder          |

## Review at scale (new)

Design log 42: step 25, initiative `review-at-scale`. A Sync finds what TMDB
holds and keeps trying until a gap is filled; a long review reads by title and
by kind and settles in bulk; every Season can be given art. Shipped (✅); its
refactor (issue 366) spelled each new rule once — `DASHES`, `idListBody`,
`kindFilter`, `opensSeriesResolve` — and gave the form's Season posters their
own hook, `useSeasonPosters`.

| Term                 | Definition                                                                                                                                                                                                                                                                                                      | Aliases to avoid                             |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Search ladder**    | The ordered TMDB searches for one title, at most four, asked until one answers a result: the title with its year, the title without it, its **Search query**, and the part before a `:` or `-` subtitle. `enrichment/searchLadder/`, pure; the run's look-up and the review's search box both climb it.         | retry, fallback search, fuzzy search         |
| **Search rung**      | One step of the **Search ladder**: a query and a year or `null` (`SearchRung`).                                                                                                                                                                                                                                 | attempt, try, variant                        |
| **Search query**     | A title as TMDB is asked it: the **Title key**'s tail strip, **Release noise** dropped, `&` read as `and`, and every character that is not a letter or a digit a space — quotes and dashes with them. `searchQuery`, beside `titleKey`. Not the **Title key**, which is for comparing.                          | cleaned title, normalised title              |
| **Release noise**    | The whole-word tags a folder name carries that no title does — `BluRay`, `x264`, `WEB-DL`, `REMUX`, … — `RELEASE_NOISE` beside `titleKey`; it and everything after its first word are dropped by `searchQuery`.                                                                                                 | junk, tags, scene tags                       |
| **Unmatched**        | A **Movie** or **Series** with no `tmdb_id`: never written by a **Sync**. Always in the `missing` **Enrichment scope**, whatever details it holds.                                                                                                                                                              | unsynced, not found, failed                  |
| **Sync gap**         | What puts a title in the `missing` **Enrichment scope**: not **Full details**, or **Unmatched**, or — a series — an **Episode** without a title, an air date or a **Still**, or a **Season** on disk without a **Season poster**. `syncGap`, SQL spelled once in `library/enrich/`.                             | missing data, incomplete                     |
| **Accordion**        | `components/Accordion/` (`mol.Accordion`): a header button — chevron, label, count, optional actions — over a body unmounted while closed; controlled by `expanded` and `onToggle`, a **Control**, domain-free.                                                                                                 | disclosure, collapsible, expander, `details` |
| **Review group**     | The **Problems** of one **Review step** that share a title, drawn as one **Accordion** — closed by default, hard kinds' groups first — or, for one Problem, as its bare row. `reviewGroups`, pure, in `reviewView/`. The Sync's review has none.                                                                | section, bucket, title group                 |
| **Kind filter**      | The `PillTabs` over a review — _All N_, then each kind present with its count — drawn only with two kinds or more; screen state, never in the URL. `kindFilter` in `src/utils/`, each review handing it its own order and words.                                                                                | tabs, category filter                        |
| **Bulk action**      | One press that settles every row a **Review group** or a **Kind filter** covers: _Skip all_ (**Dismiss**), _Import all as guessed_ (`no-row`) and _Keep all mine_ (`differs`), each answered with the whole run to redraw from. Its `ids` are read by `idListBody`, the route layer's one reader of an id list. | batch, mass action, select all               |
| **Season choice**    | One **Season** in a single-series **Sync**'s Seasons section: its held **Season poster** beside up to ten TMDB posters — the season's own, then the series' marked _Series poster_ — a press storing that image and replacing the held one (`SeasonChoice`).                                                    | season picker, season candidate              |
| **Enrichment scope** | As before; log 42: `missing` is every title with a **Sync gap**, not only those without **Full details**.                                                                                                                                                                                                       | sync mode, target, filter                    |
| **Season poster**    | As before; log 42: replaced by a **Season choice** press, and set or removed from a file in the **Series edit job** and the series add — one `SeasonPosterSlot` per Season, held by `useSeasonPosters` — the run itself still never replaces one.                                                               | season art, season cover, season thumbnail   |
| **`failed`**         | The hard **Problem** for an import that broke: one per film, and since log 42 one per **Show folder**, its reason the count and the first error, its detail the episodes.                                                                                                                                       | error row, copy failure                      |

## TMDB ratings (new)

Design log 43: step 26, initiative `tmdb-ratings`. A title the family has not
rated draws TMDB's score as its stars, marked as TMDB's; the family's own
**Rating** always wins and is never written by TMDB. Planned (🔜).

| Term                        | Definition                                                                                                                                                                                                                                                                                                                       | Aliases to avoid                                  |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **TMDB rating** (new)       | The **TMDB score** read as a **Rating**: `round(tmdb_score)` half-star units, so `7.4` is 3½ ★. Never stored — derived where it is drawn, as `tmdbRating` in `src/utils/shownRating/`, and, as `shownRatingSql`, where it is sorted.                                                                                             | TMDB stars, community rating, score (for this)    |
| **Shown rating** (new)      | What a surface draws for a title: its **Rating** when the family set one, else its **TMDB rating** while **TMDB ratings** is on, else **Unrated**. `shownRating` in `src/utils/`, `shownRatingSql` in `library/browse/`; _Highest rated_ and the **Minimum rating** read it.                                                     | effective rating, display rating, fallback rating |
| **Rating source** (new)     | Whose a **Shown rating** is: `household` or `tmdb` (`RatingSource`). A `tmdb` one is drawn as **TMDB-marked stars**.                                                                                                                                                                                                             | origin, provider                                  |
| **TMDB-marked stars** (new) | How a **TMDB rating** is drawn on every surface: the same accent stars as the family's, the value followed by a small `TMDB` tag — `StarRating`'s `tag`, answered for a **Rating source** by `tmdbMarks`, the **Rating picker**'s `placeholder` and `placeholderTag`; the word is `TMDB_TAG`.                                    | grey stars, muted stars, TMDB badge               |
| **TMDB ratings** (new)      | The household's on/off preference (`settings.tmdb-ratings`, `Settings.tmdbRatings`, default **on**), the Display group's _Fill in ratings from TMDB_ row. Held by `DisplayPreferenceProvider` beside **Ultrawide margins**, `null` read as off; a **Single-signal write**, `POST /api/settings/tmdb-ratings { value: boolean }`. | TMDB fill, auto-rating, rating fallback           |

## Episode stills (new)

Design log 44: step 27, initiative `episode-stills`. When TMDB has no **Still**
for an **Episode**, a **Sync** takes one from the episode's own video. Planned (🔜).

| Term                   | Definition                                                                                                                                                                                                                                                                                                                                                                               | Aliases to avoid                          |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Frame still** (new)  | A **Still** a **Sync** takes from the **Episode**'s own video at the **Frame point**, when TMDB offers none for it. `Playback.frame` takes it through the **Playback component**'s `spawn`. It is stored as `<stem>.frame.jpg` in the Series folder's `season-NN/`. A **Linked video** is read, never written into. It is drawn and exported exactly like any other Still, with no mark. | thumbnail, screenshot, grab, bare "frame" |
| **Frame point** (new)  | Where a **Frame still** is taken: a third of the video's own duration (`FRAME_POINT` in `playback/frameArgs/`), read off the file and never off `runtime_minutes`. With no duration, there is no Frame still.                                                                                                                                                                            | offset, timestamp                         |
| **Frame budget** (new) | How long `Playback.frame` waits for a picture: 20 s. When it runs out, the process is killed and the answer is `null`.                                                                                                                                                                                                                                                                   | timeout (in prose)                        |
| **Still source** (new) | Where an **Episode**'s **Still** came from: `tmdb`, `frame` or `picked` (`episodes.still_source`, migration 14), `NULL` exactly when there is no Still. Server side only. A Sync replaces a `frame` Still with TMDB's; it never replaces a `tmdb` or `picked` one.                                                                                                                       | origin, provider                          |
| **Still plan** (new)   | What `planEpisode` answers for an Episode's art: `{ kind: 'tmdb', path }`, `{ kind: 'frame' }`, or `null`.                                                                                                                                                                                                                                                                               | still fill                                |

## Add and sync (new)

Design log 45: step 28, initiative `add-and-sync`. A title added by hand is
filled from TMDB by a **Single-title Sync** run straight after its save. Planned (🔜).

| Term                         | Definition                                                                                                                                                                                                                                                                                                                                                          | Aliases to avoid                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **Add and sync** (new)       | The **Movie form**'s plain-add option, the `EnrichCheckCard` ticked (`enrich` in `useMovieForm`), on both **Form kinds**, off on every mount: the save replaces `/add` with the new title's page, then pushes the **Enrichment flow** for that title, **Started on arrival**. Not offered on an edit or a Resolve. With it off, the add ends on its **Fresh home**. | auto-sync, quick add, smart add |
| **Started on arrival** (new) | The **Enrichment flow** opened with `?start=1` (`EnrichQuery.start`) pressing its own Start once — when the summary and the arrival read have both landed, with setup's defaults — then replacing the URL without the parameter. Never pressed over a **Let-go line**, nor when the run already belongs here; Start's own rules answer no key, offline and busy.    | auto-start, autostart, kick off |

## Audio tracks (new)

Design log 46: step 29, initiative `audio-tracks`. A film with several audio
languages opens on the household's language, and the player switches track
mid-film. The server maps the stream; nothing about a track is stored. Planned (🔜).

| Term                               | Definition                                                                                                                                                                                                                                                                        | Aliases to avoid                               |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| **Audio track** (new)              | One audio stream of a video as the **Playback read** offers it (`AudioTrack`): its **Audio track index**, its language named in English or `null`, its label, whether the file marks it default, and its own **Playback path**. A track that cannot play is not offered.          | dub, language track, sound track, audio stream |
| **Audio track index** (new)        | A track's place among the file's **audio** streams, from 0 — ffmpeg's `0:a:N` and the stream URL's `?a=`, absent meaning 0. Never the stream's index in the container.                                                                                                            | stream index, track id, track number           |
| **Preferred audio language** (new) | The household's language for a film's opening **Audio track** (`settings.audio-language`, `Settings.audioLanguage`, `English` until set), chosen from the **Language pool** in the Playback card's _Audio_ block; a **Single-signal write**, `POST /api/settings/audio-language`. | default audio, audio lang, dub language        |
| **Audio picker** (new)             | The player's _Audio_ button before CC and the `Menu` it opens upward (`AudioMenu`), one item per offered **Audio track**; drawn only with two or more. `a` moves to the next track.                                                                                               | audio selector, track menu, language menu      |
| **Audio choice** (new)             | The language of the **Audio track** a viewer last picked by hand, held by `PlayerScreen` for the sitting and handed to the next episode; forgotten when the player is left, never stored, never written to the **Preferred audio language**.                                      | remembered track, sticky audio, last language  |

## Manage library (new)

Design log 47: step 30, initiative `manage-library`. One Settings page lists
every title the library holds, and a Delete takes a title out completely — a
**Linked video**'s files to the Recycle Bin. _Add a show folder_ is step 31.
Planned (🔜).

| Term                          | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Aliases to avoid                                     |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Manage library page** (new) | The Settings sub-page at `/settings/library` (`ManageLibraryPage`, organism `features/manage-library/ManageLibrary/`): every title as a **Title row**, A–Z, under _Movies N_ / _Series N_ `PillTabs`; reached from the Library group's _☰ Manage library_ row, its **Landing** Settings.                                                                                                                                                                                                                                                                 | library admin, library manager, overview, title list |
| **Title row** (new)           | One title on the **Manage library page** (`TitleRow`): the folder tile, its title and year, its path, _Linked_ or _Copied_, its files, its **Details state**, an _Edit ▾_ menu (_Edit details_, _Sync with TMDB_) and a ⋯ menu (**Clear details**, _Delete…_).                                                                                                                                                                                                                                                                                            | folder row, managed folder row, library row          |
| **Library title** (new)       | The wire shape of one **Title row** (`LibraryTitle`), a film or a series, read by `GET /api/library-titles` for both tabs at once — off `media/libraryTitleList`, out of the route — and echoed by **Clear details**.                                                                                                                                                                                                                                                                                                                                     | managed title, title entry                           |
| **Details state** (new)       | What a title's details are, read off its row and never off a history: `synced` (a `tmdb_id`), `none` (nothing a **Sync** writes is held) or `own` (anything else); the **Title row**'s dot — _Synced with TMDB_, _No details_, _Your own details_.                                                                                                                                                                                                                                                                                                        | metadata status, edited by hand, sync status         |
| **Clear details** (new)       | Setting a title back to its title, its files, its runtime and its household signals: everything else a **Sync** can write — the match, the fields, the art, Season posters, each episode's title, air date and **Still** — is cleared, so the title is **Unmatched**. `POST /api/movies/:id/clear-details` (and `/series/`).                                                                                                                                                                                                                              | clear metadata, reset title, unmatch, wipe           |
| **Linked files** (updated)    | What a **Delete** leaves where it lies for a title with a **Linked video**, as _What stays_ words it (`LinkedFiles`, `media/linkedFiles/`, a kind only since log 52): `folder`, its **Source folder** whole, when no other held title lies in it and it is not a **Library folder**; `videos`, its linked videos no other held title links, in a shared folder; `shared`, every video is another title's too (log 51); `unreachable`, its Library folder unreadable. `null` for a copied title. Was what a Delete moved to the Recycle Bin (logs 47, 51). | linked folder, source files                          |
| **Shell trash** (retired)     | ~~The **Shell handshake**'s `trash` / `trashed` request and answer, through which the **Server process** asked main to move **Linked files** to the Recycle Bin with `shell.trashItem`.~~ **Retired** by log 52 with `shell/shellTrash/`, `electron/trashItems/` and `media.trashLinked`: nothing in FamilyFlix moves an **Original** anywhere.                                                                                                                                                                                                           | recycle, delete from disk, rm                        |

## Add a show folder (new)

Design log 48: step 31, initiative `add-a-show-folder`. The series add takes a
whole **Show folder** in one pick, and both kinds of add **Link** by default.
Planned (🔜).

| Term                       | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                | Aliases to avoid                                |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Show folder pick** (new) | _＋ Add show folder_ on the series add: one **Show folder** chosen with the **Folder bridge**'s `pickOne()` and read by the server, its videos landing as **Found file** **Episode file rows**. One per form; a second replaces the first's rows. Drawn only in the shell. Since log 69 the read (never the dialog) runs on **Loader timing**: _＋ Add show folder_ locks, and once **Shown** draws the 18px mark with _Reading folder…_. | folder import, add season folder, bulk add      |
| **Show folder read** (new) | What the server answers for a picked folder (`ShowFolderRead`, `GET /api/show-folder`, `import-export/readShowFolder/`): its **Title guess**, the **Library folder** it lies under (read by `listedFolderOf`) or `null`, the held series it already is or `null`, its numbered episodes, **Unplaced** videos and stray-subtitle count.                                                                                                    | folder scan (that is the run's), folder preview |
| **Show folder row** (new)  | The filled _Show folder_ row above the **Episode file rows**, `FileField`'s furniture: the picked path in mono, its ✕ taking the folder's rows off the form.                                                                                                                                                                                                                                                                              | folder chip, source row                         |
| **Path bridge** (new)      | `pathOf(file)` on the **Folder bridge**, over Electron's `webUtils.getPathForFile`: a picked `File`'s absolute path, `''` for none — what lets the movie add **Link** its video.                                                                                                                                                                                                                                                          | file path API, File.path                        |
| **Placed video** (new)     | What `import-backup/placeFoundVideo/` makes of a **Found file**'s video under an **Import mode**: a **Linked video** when Link and it lies under a listed **Library folder**, else a **Copy-in**. One rule for a run (`placeVideo`), a **Resolve** and the **Movie form**'s add (`placeFoundVideos`, the rule over a list, which owns the Link refusal).                                                                                  | imported video, linked-or-copied                |

## Start on Series (new)

Design log 49: step 32, initiative `start-on-series`. The household chooses,
in Settings, which **Library tab** FamilyFlix opens on. Shipped (✅).

| Term                   | Definition                                                                                                                                                                                                                                                                                                                                                                             | Aliases to avoid                                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Library tab** (new)  | One of the three values the **Library tabs** switch between, `LibraryTab = 'movies' \| 'series' \| 'playlists'`, spelled once as `LIBRARY_TABS` in `src/types/browse.ts`. The URL writes it as `tab`, omitted at `movies`, and `useLibraryTab` (`src/hooks/`) reads it back; `isLibraryTab` and `libraryTabOptions` (`src/utils/`) are its guard and its labelled pills.               | tab name, view, section                          |
| **Start tab** (new)    | The household's preference for the **Library tab** FamilyFlix opens on (`settings.start-tab`, `Settings.startTab`, default `movies`): the Display group's _Start on_ row, drawn as **Pill tabs**. Held by `DisplayPreferenceProvider`; a **Single-signal write**, `POST /api/settings/start-tab { value }`. Applied on the **Launch entry** alone.                                     | default tab, home tab, landing tab, start screen |
| **Launch entry** (new) | The router's first entry on bare `/` with no query (`location.key === 'default'`): a window load, a reload of `/`, a **Factory reset**'s reload. The only entry the **Start tab** acts on: `StartTabGate` draws nothing until `useStartTabSettled` has read it and, for Series or Playlists, replaced the entry with `/?tab=series` or `/?tab=playlists`; a refused read draws Movies. | startup, boot, first load, home                  |

## Subtitle picker (new)

Design log 50: step 33, initiative `subtitle-picker`. With two or more
**Subtitles** the CC pill opens a menu to choose one, or _Off_; the choice
carries across a sitting. Client only. Shipped (✅).

| Term                      | Definition                                                                                                                                                                                                                                                      | Aliases to avoid                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Subtitle picker** (new) | The CC pill as a menu trigger and the `Menu` it opens upward (`SubtitleMenu`): _Off_, then one item per **Subtitle** in track order, the showing one marked. Drawn only with two or more Subtitles; with one, the pill is the plain toggle. `c` still toggles.  | CC menu, caption menu, subtitle selector, track menu |
| **Subtitle choice** (new) | What a viewer last did by hand to the subtitles (a pick, the pill, `c`), held by `PlayerScreen` for the sitting: the showing **Subtitle**'s language, or `null` for off. Handed to the next episode; forgotten when the player is left, never stored or posted. | sticky subtitles, remembered subtitle, last caption  |
| **Subtitle label** (new)  | What the **Subtitle picker** draws for one **Subtitle**: its language, with ` · Track N` (its place in track order, from 1) after each of two that share one. `subtitleLabel`, pure, in `features/player/`. Never the filename.                                 | subtitle name, track title, filename                 |

## Library audit

Design log 51: step 34, initiative `library-audit`. Every Library flow walked
live against real folder shapes; what broke is fixed: a held title is known by
its files, a Delete keeps a linked title's files unless asked, a title taken
out stays out, the shapes real shows come in are read as shows, and a film
with no genre is drawn. Shipped (✅).

| Term                         | Definition                                                                                                                                                                                                                                                                                                                                                                                                              | Aliases to avoid                                 |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Held video** (new)         | The second **Already in library** rule: a found video that is already a held title's **Linked video** (same **Library folder**, same relative path) or a held episode's **Source file** makes its title held, and its folder is then recorded. `storage.titleHolding` answers the `HeldTitle` (kind and id) that plays it; also behind a **Show folder read**'s held series and the movie add's refusal.                | file match, duplicate check, path match          |
| **Recycle choice** (retired) | ~~The **Delete dialog**'s two `ChoiceCard`s for a linked title in the shell: **Keep the files** and **Move them to the Recycle Bin**, sent as `?files=trash`.~~ **Retired** by log 52: a Delete never touches an **Original**, so the dialog draws _Keep the files_' words with no choice, and the routes take no query.                                                                                                | trash checkbox, delete files option, hard delete |
| **Left-out video** (new)     | A video in a **Library folder** whose title the household deleted while keeping its files, or an episode removed in the **Series edit job**: `left_out_videos (library_folder_id, video_path)`, relative with forward slashes (migration 15). Skipped by every **Folder scan** and sheet import, with one `info` line per run.                                                                                          | ignored file, excluded, blacklist, hidden        |
| **Delete facts** (new)       | What a **Delete dialog** reads to say what goes and what stays: a title's `path`, its **Linked files** and its original in a **Library folder** (`originalPath`). The Manage library list carries them on each **Library title**; the movie and series detail reads answer them as `deleteFacts`, off the same list, so a page's dialog says what Manage library says.                                                  | delete info, delete subject, file facts          |
| **Bring back** (updated)     | The **Folder row**'s text button beside _N videos left out_: forgets that folder's **Left-out videos** (`DELETE /api/library-folders/:id/left-out`), so the next scan that walks the folder adds them: **Scan all folders**, as the folder is no **New folder** (log 54). A hand add of a left-out video forgets it too.                                                                                                | restore, undelete, unignore                      |
| **Other row** (new)          | The last row of the Movies home, _Other movies_: every **Movie** with no **Genre**, capped at 15 like a **Genre row**; its **View all** opens the **Genre page** in its `other` mode at `/genre-less`. Narrowed by a search, the rating and the sort; left out by a genre filter.                                                                                                                                       | uncategorised, unsorted, no-genre row, misc      |
| **Missing video** (new)      | A held film's video whose file is not there: `playback.videoFile` answers `missing` (an `unreachable` one is not missing). Such a film holds a found video only on evidence, never by **Title key**. The **Missing video** rule, third in **Already in library**: a found video no earlier rule placed, named as exactly one held film's Missing video (a copy keeps its source's name). Films only (log 51 follow-up). | dead record, broken title, orphan, lost file     |
| **Found again** (new)        | A held film with a **Missing video** taking a found video that its folder on record or the **Missing video** rule matched: placed by the run's **Import mode**, its runtime derived again, its folder recorded, its title, details and watch history untouched. Logged as the `✓ Updated` line naming `video`.                                                                                                          | relink, repair, restore, recover                 |

## Keep originals

Design log 52: step 35, initiative `keep-originals`. FamilyFlix never deletes
an **Original**: a Delete of a linked title removes only its link, and of a
copied title only FamilyFlix's own copy. The **Recycle choice** and the
**Shell trash** are retired.

| Term                              | Definition                                                                                                                                                                                                                                                                                                                        | Aliases to avoid                                                             |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Original** (new)                | A file FamilyFlix did not write: anything outside the **Managed media directory**, such as a **Linked video**, a copied title's source in its **Library folder**, or a file a **Write target** left beside it. Never deleted by FamilyFlix; every `Media` removal is contained in the Managed media directory (log 52).           | source file (say **Source file** only of an episode's), user file, real file |
| **Media directory refusal** (new) | The Library folder add's fourth rule (`admitFolder`'s `media` **FolderRefusal**, `409`): a path that is, lies inside or holds the **Managed media directory** is refused with _That folder overlaps where FamilyFlix keeps its own copies. Choose another one._, so no **Factory reset** or **Delete** can reach an **Original**. | media overlap, root clash                                                    |

## Loading states

Design log 53: step 36, initiative `loading-states`. The FF mark as a sign of
work, for actions the household or the maintainer starts and for the app's
start-up; page and detail loads keep their **Skeletons**.

| Term                      | Definition                                                                                                                                                                                                                                                                                                       | Aliases to avoid                            |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **Logo loader** (new)     | The FF mark as a loader, `primitives/LogoLoader/` from `prim.LogoLoader`: the two Fs take turns rising (indeterminate) or fill left to right with `progress` (determinate), with an optional label and detail, as a `role="status"`. Never in a button.                                                          | spinner, throbber, FF overlay, logo spinner |
| **Busy phase** (new)      | Where an action the user started stands: `idle`, `waiting` (running, under 300ms, nothing drawn but the control locked) or `shown` (the loader drawn). `BusyPhase` in `src/types/busy.ts`; what every in-flight state (`saving`, `deleting`, `resetting`…) is typed as.                                          | loading flag, pending, in flight            |
| **Loader timing** (new)   | The one rule every action loader keeps, `useDelayedBusy` in `src/hooks/`: shown only after **300ms** of work, and once shown held for at least **500ms**, the outcome (a leaving, a close, a snackbar, an error line) waiting out the hold.                                                                      | debounce, spinner delay, min duration       |
| **Busy button** (new)     | A `Button` whose `busy` is not `idle`: disabled and `aria-busy`, its variant's face and idle width kept; once **Shown**, its **Busy label** in place of its label.                                                                                                                                               | loading button, spinner button              |
| **Busy label** (new)      | The _-ing_ form a **Busy button** shows once **Shown** (_Saving…_, _Adding…_, _Clearing…_, _Deleting…_), with a shine sweeping across it in the button's own ink; a fade under reduced motion.                                                                                                                   | shimmer text, loading text                  |
| **Locked** (new)          | A **Modal** that can't be dismissed (`locked`): Escape and the scrim ask nothing and the ✕ is not drawn. The **Delete dialog** and **Reset dialog** from their confirm press until the action settles; nothing else.                                                                                             | blocking, non-dismissable, modal lock       |
| **Dialog loader** (new)   | The face a **Locked** dialog turns into once **Shown**: a **Bare modal** holding a 64px **Logo loader** and its label, `components/DialogLoader/`, `aria-busy`. _Deleting “Coco”_, _Erasing everything_; no step detail.                                                                                         | progress dialog, overlay, busy modal        |
| **Start-up splash** (new) | What the shell's window draws from `whenReady` until the server's `ready` lets the app load over it: the 88px tile and **Logo loader** with _Opening your library_ on `bg`, a static page from `electron/splashPage/`. The only full-screen loader; a server that never comes is the **startupFailed** dialog's. | boot screen, loading screen, splash overlay |

## Scan new folders

Design log 54: step 37, initiative `scan-new-folders`. A scan walks only the
folders no run has walked yet, and the Sync it hands on to covers only what the
run added.

| Term                          | Definition                                                                                                                                                                                                                                                                                                     | Aliases to avoid                               |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| **New folder** (new)          | A listed **Library folder** no run has walked to review: `library_folders.scanned_at` null (migration 16), `scannedAt` on the wire. Its **Folder row** reads _Not scanned yet_, or _N titles · not scanned yet_. A run that reaches review marks every folder its walk read; an **Unreachable** one stays new. | unscanned folder, fresh folder, pending folder |
| **Scan scope** (new)          | Which listed folders a **Folder scan** walks: `new` (the **New folders**) or `all` (every one). `SCAN_SCOPES` / `ScanScope` in `src/types/import.ts`, required on `POST /api/library-folders/scan`; chosen by `foldersToScan`.                                                                                 | scan mode, scan filter                         |
| **Scan new folders** (new)    | The group Scan's `primary` press: a **Folder scan** in the `new` **Scan scope**, disabled with no **New folder**.                                                                                                                                                                                              | scan, quick scan                               |
| **Scan all folders** (new)    | The group Scan's `secondary` press: a **Folder scan** in the `all` **Scan scope**, disabled with no folder listed. Formerly _Scan folders_; how a new title dropped into a scanned folder, or a brought-back **Left-out video**, arrives.                                                                      | rescan, full scan, Scan folders (retired)      |
| **Just what was added** (new) | The `added` **Enrichment scope**: every title created since `since` (an import run's `startedAt`), plus a held **Series** with an **Episode** created since. Plans fields as _Everything_ does. Its card is drawn only on `/enrich?added=`, where an import's _Finish_ lands.                                  | new titles, this run, recent                   |

## Intro animation

Design log 55: step 38, initiative `intro-animation`. A cold start plays the
handoff's option 2a in the renderer, ending with the wordmark in the header.
Shipped (✅); its refactor (issue 509) made the **Wordmark** no control
anywhere, left focus where it is at the end, and let the welcome take the
**Start-up splash**'s place on an ordinary start, its loader kept for a **Slow
start**.

| Term                          | Definition                                                                                                                                                                                                                                                                                                                             | Aliases to avoid                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **Welcome splash** (new)      | The renderer's cold-start animation from `handoff-welcome-splash/` option 2a: the Fs drop in, _FamilyFlix_ rises letter by letter, a light sweeps both, and the wordmark glides into the header. `src/App/WelcomeSplash/`, driven by `WelcomeProvider`; a `role="status"` named _Opening FamilyFlix_.                                  | splash (alone), intro, intro animation, boot animation |
| **Cold start** (new)          | When the **Welcome splash** plays: the renderer's first entry is a **Launch entry** and the window's session has no `familyflix.welcomed` flag in `sessionStorage`. A reload, a crash reload or a **Factory reset**'s reload is not one; a deep link never is.                                                                         | first launch, app start, fresh start                   |
| **Welcome phase** (new)       | Where the **Welcome splash** stands: `intro`, `holding`, `handoff`, `skipping` or `done`. `WelcomePhase` in `src/App/welcomeStep/`, stepped by the pure `welcomeStep`.                                                                                                                                                                 | splash state, animation step                           |
| **Welcome intro** (new)       | The `intro` **Welcome phase**: the first 1950ms (900ms under reduced motion), drop, letters and sweep, never cut short for a home that is ready early; long enough for the last letter's sweep to end before the glide.                                                                                                                | intro, opening                                         |
| **Welcome hold** (new)        | The `holding` **Welcome phase**: the intro's last frame kept, with a **Logo loader** at the mark's width beating in the mark's place, until the header wordmark is mounted.                                                                                                                                                            | waiting screen, splash loader                          |
| **Wordmark handoff** (new)    | The `handoff` **Welcome phase**, 500ms (400ms reduced): the mark fades and shrinks, the splash wordmark glides onto the header's measured `LogoMark`, the splash fades out and the **Home layer** fades in. At its end the header wordmark is shown and focus is left where it is (updated, issue 509: it moved to the logo button).   | handoff (alone), transition, morph                     |
| **Home layer** (new)          | `WelcomeProvider`'s wrapper around the route table: transparent through the **Welcome intro** and **Welcome hold**, so the home lays out unseen; faded in by the **Wordmark handoff** or a skip; a plain wrapper once `done`.                                                                                                          | home overlay, underlay                                 |
| **Launch entry** (updated)    | As before; the test is now `isLaunchEntry` in `src/utils/`, read by `useStartTabSettled` and by the **Cold start** rule.                                                                                                                                                                                                               | startup, boot, first load, home                        |
| **Start-up splash** (updated) | The shell's page while the server starts. Its first paint is bare `bg`, the **Welcome splash**'s first frame, so an ordinary start shows the welcome alone; the 88px tile, its beat and _Opening your library_ fade in only on a **Slow start** (issue 509). Still the only loader drawn before the app exists.                        | boot screen, loading screen, splash overlay            |
| **Slow start** (new)          | A server not ready `SLOW_START_MS` (2000ms, `electron/splashPage/`) after the window opened: twice the slowest start in the **Shell log**. Only then does the **Start-up splash** draw its loader, by a CSS delay in the static page. Not **Loader timing**, which is for actions the household starts.                                | slow boot, long load, delayed start                    |
| **Wordmark** (updated)        | As before, and never pressable anywhere, the header's included (issue 509): brand, not navigation. The header's is also the **Wordmark handoff**'s landing place, hidden while the **Welcome splash** is up. The splash's own letters copy its typography at splash size, since the primitive's two words can't rise letter by letter. | logo, brand name                                       |

## Linux build

Design log 56: step 39, initiative `linux-build`. Every **Release** carries a
Linux **AppImage** for SteamOS beside the Windows **Installer**, both built
from the one tag and smoked before the draft is published. Shipped (✅) as
v0.14.0, its Deck smoke fixed in v0.14.1 (issues 519 to 521), whose update the
Deck took itself; its refactor (issue 522) spelled the synopsis once, escaped
the **Menu entry**'s path and made the executable bit part of the **FFmpeg
target**.

| Term                           | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                          | Aliases to avoid                                   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **Platform build** (new)       | One platform's install file in a **Release**, with its update metadata: the **Installer** with `latest.yml` and its blockmap for Windows, the **AppImage** with `latest-linux.yml` for Linux. Each is one leg of the release workflow's `package` matrix.                                                                                                                                                                                           | install file, release file, artifact (bare), build |
| **AppImage** (new)             | `FamilyFlix-x86_64.AppImage`: the Linux **Platform build**, one self-contained executable file kept in `~/Applications/` on the Deck. Its name carries no version, so an **Install** overwrites it in place and the KDE menu entry pointing at it survives.                                                                                                                                                                                         | Linux installer, package, .deb, Flatpak            |
| **Installer** (updated)        | As before: the Windows **Platform build** alone, `FamilyFlix-Setup-<version>.exe`. Never the Linux file.                                                                                                                                                                                                                                                                                                                                            | setup (bare), MSI, Linux installer                 |
| **Desktop Mode** (new)         | SteamOS's KDE desktop, where FamilyFlix runs as on any Linux desktop: the only mode it is installed, smoked and supported in. Game Mode is out of scope entirely (log 56 Q9).                                                                                                                                                                                                                                                                       | desktop (bare), PC mode                            |
| **FFmpeg pin** (updated)       | `electron/packaging/ffmpegPin.json`, keyed by platform: `win32` (gyan.dev essentials, zip) and `linux` (BtbN linux64 GPL, tar.xz), each `{ version, url, sha256 }` of the same version line. `electron:ffmpeg` fetches the running platform's and refuses a digest that differs.                                                                                                                                                                    | ffmpeg version, latest ffmpeg                      |
| **FFmpeg target** (new)        | `ffmpegTarget(platform)` in `electron/scripts/ffmpegTarget/`: pure, what a platform's **FFmpeg pin** archive is (`zip` or `tar.xz`), which entries are taken, under what names and whether each ships executable (updated, issue 522: `ffmpeg` and `ffprobe` do, the licence not), and the README's build line.                                                                                                                                     | ffmpeg config, platform map                        |
| **Shell paths** (updated)      | As before, with the platform as a third argument (default `process.platform`): `ffmpeg` and `icon.png` off Windows, `ffmpeg.exe` and `icon.ico` on it.                                                                                                                                                                                                                                                                                              | cwd, app root (alone), paths config                |
| **App mark** (updated)         | As before, rendered also to `electron/assets/icon.png` at 512: the window's and the **AppImage**'s icon off Windows. `icon.ico` stays the Windows one.                                                                                                                                                                                                                                                                                              | app icon (loosely), logo, favicon                  |
| **Package smoke** (updated)    | The proof of a **Draft release**, in two halves: the **Installer** on the maintainer's and the parents' Windows PCs, and the **AppImage** on the Steam Deck in **Desktop Mode**. Both halves pass before the draft is published.                                                                                                                                                                                                                    | QA, manual test (bare), install test               |
| **Release** (updated)          | As before, carrying two **Platform builds** from v0.14.0 on. A draft missing either is not published, except as a **Windows-only release**.                                                                                                                                                                                                                                                                                                         | build, version, deploy                             |
| **Windows-only release** (new) | A **Release** published with the **Installer** alone because its Linux leg or the Linux half of its **Package smoke** failed: any AppImage files are deleted from the draft first, the notes say _Windows only_, and the Deck keeps its version until the next Release (log 56 Q21). Never the other way round, and never by choice.                                                                                                                | partial release, hotfix release                    |
| **Menu entry** (new)           | `~/.local/share/applications/FamilyFlix.desktop`, named for the window's app id, with the **App mark** as `familyflix.png` in the hicolor theme: written by an **AppImage** run itself, at launch, only where it would change, never deleted (log 56 amendment, issue #520). Its `Exec` names the AppImage's path and carries no `--no-sandbox`; its `Exec` and `TryExec` escape that path as the Desktop Entry spec reserves (updated, issue 522). | desktop file, shortcut, launcher, KDE menu item    |
| **AppImage** (updated)         | As before, given its **Menu entry** by its own first launch rather than by hand or a helper app: the README's third step is _open it once_.                                                                                                                                                                                                                                                                                                         | Linux installer, package, .deb, Flatpak            |

## Tidy into folders

Design log 57: step 40, initiative `tidy-into-folders`. A video lying loose at
a **Library folder**'s top level is given a folder of its own, from the scan's
Review step or from its **Folder row**, so the next walk finds it as a film.

| Term                       | Definition                                                                                                                                                                                                                                                                           | Aliases to avoid                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| **Loose video** (new)      | A video file lying directly in a **Library folder**'s root, which the walk never reads as a film: not an extra (a sample, a trailer), not a **Held video**, not a **Left-out video**. One level down, several films' videos are a **Collection folder**, never loose.                | bare file, orphan video, stray video, unsorted    |
| **Companion file** (new)   | A non-video file beside a **Loose video** whose name starts with the video's stem and a `.` or `-` (`Apex (2026).en.srt`, `Apex (2026)-poster.jpg`); it moves with the video. Never another video.                                                                                   | sidecar, attachment, related file                 |
| **Tidy** (new)             | One move a maintainer's press makes: a **Loose video**, or a loose show's episodes, and their **Companion files**, renamed into a new folder in the same root, all or nothing. The only time FamilyFlix moves a file inside a **Library folder**; files keep their names.            | organise, sort, relocate, clean up, auto-folder   |
| **Tidy folder name** (new) | The folder a **Tidy** makes: the name a **Folder scan** would give the film (`Title (Year)`, the `no-row` guess's spelling), or a loose show's name read before its **Episode tag**, made safe. A root already holding that name leaves the video loose.                             | target folder, new folder (that is log 54's term) |
| **Tidy plan** (new)        | What one **Library folder**'s root offers: its **Tidies** and the loose videos kept where they are with a reason (a name already there, an episode naming no show). `GET /api/library-folders/:id/loose`, `TidyPlan`.                                                                | move list, preview                                |
| **Tidy dialog** (new)      | The `Modal` the **Folder row**'s _Tidy_ opens: the **Tidy plan**, _Left where they are_, and _Move N videos_, which moves every tidy drawn and ends on a snackbar naming _Scan all folders_.                                                                                         | tidy page, tidy screen                            |
| **`loose`** (new)          | The hard **Problem** kind a **Folder scan** files for each **Tidy** its walk finds: the row draws the destination and _Tidy into “<name>”_, which moves and then imports it under the run's **Import mode**; _Tidy all_ on its **Kind filter** pill _Loose_. A sheet run files none. | unfiled, untidy                                   |
| **Folder row** (updated)   | Since log 57, a folder with **Loose videos** draws _N loose videos_ and the text button _Tidy_, which opens the **Tidy dialog**, under its left-out line.                                                                                                                            |                                                   |

## Folder layout

Design log 58: step 41, initiative `folder-layout`. Every title in a **Library
folder** has one shape on disk, which a scan reads, the **Layout fill** and an
**Export** write, and one sheet in `Meta/` describes row for row.

| Term                                           | Definition                                                                                                                                                                                                                                                                                                                                                                  | Aliases to avoid                                  |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Folder layout** (new)                        | The one shape a **Library folder** and an **Export folder** have: **Title folders** in the root, each holding its video(s), an **Images folder** and a **Subtitles folder** in fixed places, and a **Meta folder** beside them. Nothing else is read. Its names and the two rules a reader and a writer share live in the `folderLayout` media unit.                        | structure, convention, scheme, format             |
| **Title folder** (new)                         | A folder directly in a Library folder's root named `Title (Year)`, a series by its first year (`Severance (2022)`): a film when it holds one video loose, a series when it holds **Season folders** and no loose video.                                                                                                                                                     | movie folder (that is the managed one), title dir |
| **Folder key** (new)                           | A **Title folder**'s name, read as its title and year (`folderKeyOf`), and the `Folder` cell every sheet row carries; how a row is matched to its folder, exactly, case folded.                                                                                                                                                                                             | folder name, slug, title key (that is log 13's)   |
| **Images folder** (new)                        | `Images/` in a **Title folder** or a **Season folder**: the image whose name ends in `poster` is the poster, in `backdrop` the backdrop; a Season's holds `Stills/`, each **Still** named by its **Episode tag**. `IMAGES_FOLDER` and `STILLS_FOLDER` in code.                                                                                                              | art folder, artwork                               |
| **Subtitles folder** (new)                     | `Subtitles/` in a film's **Title folder**, its tracks loose, or in a **Season folder**, one `S01E01/` folder per episode holding that episode's tracks; each track's language is read off its name. `SUBTITLES_FOLDER` in code.                                                                                                                                             | subs folder                                       |
| **Meta folder** (new)                          | `Meta/` in a **Library folder**'s root (and an **Export folder**'s), FamilyFlix's own, holding the **Library sheet**; never read as a title, and a folder holding one is passed by in silence. `META_FOLDER` in code.                                                                                                                                                       | metadata folder, .familyflix                      |
| **Library sheet** (new)                        | `Meta/familyflix-library.csv`: the one sheet over every title recorded against that **Library folder** with a **Source folder**, rewritten after every change to one of its cells; read by a **Folder scan** as that folder's sheet.                                                                                                                                        | metadata sheet (retired), catalog, index          |
| **Library sheet writer** (new)                 | `import-backup/createLibrarySheet/`: listens to `LibraryStorage.onChange`, rewrites a folder's **Library sheet** a few seconds after its last change (a temporary file, then a rename), holds it while a review holds its values, flushes on shutdown.                                                                                                                      | sheet sync, autosave                              |
| **Sheet columns** (new)                        | `SHEET_COLUMNS`, the 23 columns of the one sheet in order, `Type` and `Folder` first; replaces `EXPORT_COLUMNS` and `EXPORT_EPISODE_COLUMNS`. Path cells are relative to the root holding the **Title folder**.                                                                                                                                                             | export columns (retired), headers                 |
| **Row type** (new)                             | A sheet row's `Type` cell: `Movie`, `Series`, `Season` or `Episode`. A sheet with no `Type` column is all `Movie` rows.                                                                                                                                                                                                                                                     | kind (that is a Problem's), row kind              |
| **Layout fill** (new)                          | `createLayoutFill`'s `fill(titleId)` over `fillLayout`: what FamilyFlix writes into a **Title folder** after an add, an edit or each title's **Sync**, logged as one `↓` line per file: each poster, backdrop, **Season poster**, Still (never a **Frame still**) and subtitle it holds whose slot in the **Folder layout** is empty, created exclusively, never replacing. | write-back, write target (retired), sync to disk  |
| **Layout warning** (new)                       | The one Warning line a **Folder scan** logs for a root entry it leaves out of the **Folder layout**: a folder not named `Title (Year)`, one holding neither a video nor a Season folder, one holding both, or the root's loose videos. Never a **Problem**.                                                                                                                 | layout error, invalid folder                      |
| **Source folder** (updated)                    | Since log 58, always one **Title folder**: its **Folder key**, relative to its Library folder. A film's **Source file** is never set; a hand add outside a Title folder records none.                                                                                                                                                                                       |                                                   |
| **Season folder** (updated)                    | Since log 58, a folder in a series' **Title folder** named `Season NN` (two digits or more, `Season 00` the specials), holding its episode videos loose, its **Images folder** and its **Subtitles folder**. `Seizoen`, `S01`, `Specials` and `Season 1` are no longer read. `seasonNumberOf` reads the name and `spellSeasonFolder` spells it.                             |                                                   |
| **Show folder** (updated)                      | Since log 58, a series' **Title folder**: it holds **Season folders** and no loose video. A folder of loose tagged videos is no longer one.                                                                                                                                                                                                                                 |                                                   |
| **Export folder** (updated)                    | Since log 58, the **Folder layout** less the videos: `Meta/familyflix-library.csv` or `.xlsx` and a **Title folder** per title carrying images or subtitles, so its folders merge into a Library folder by copying.                                                                                                                                                         |                                                   |
| **Export file** (updated)                      | Since log 58, the one sheet in the Export folder's `Meta/`, always named `familyflix-library` in the **Export format**: one csv, or one xlsx worksheet `Library`. The **Export name** names only the folder.                                                                                                                                                                |                                                   |
| **Sheet reader** (updated)                     | Since log 58, reads every **Row type**, the `Folder` cell and the path cells; a row's paths resolve against the Library folder its **Folder key** matched in.                                                                                                                                                                                                               |                                                   |
| **Sheet writer** (updated)                     | Since log 58, writes one table under the **Sheet columns**: one csv, or one xlsx worksheet `Library`, path cells as hyperlinks.                                                                                                                                                                                                                                             |                                                   |
| **Library folder** (updated)                   | Since log 58, read only by the **Folder layout**; its root holds the **Meta folder**, the one place FamilyFlix replaces a file in it.                                                                                                                                                                                                                                       |                                                   |
| **Collection folder** (retired)                | Log 41's folder of several films side by side. Since log 58 it is not in the **Folder layout**: each film is its own **Title folder**, and a second loose video is the `no-video` Problem.                                                                                                                                                                                  |                                                   |
| **Metadata sheet** (retired)                   | `familyflix-metadata.csv`, written once by a Sync's **Write target**. Replaced by the **Library sheet** in `Meta/`, rewritten on every change.                                                                                                                                                                                                                              |                                                   |
| **Write target** (retired)                     | The Sync's opt-in places in a Library folder (the Metadata sheet, `poster.jpg`). Replaced by the **Layout fill** and the **Library sheet**, neither a choice; _Where it is saved_ draws both as _Always_.                                                                                                                                                                   |                                                   |
| **Titles sheet**, **Episodes sheet** (retired) | The Export's two tables. Replaced by the one sheet under the **Sheet columns**.                                                                                                                                                                                                                                                                                             |                                                   |

## Rebuild whole

Design log 59: step 42, initiative `rebuild-whole`. A Library folder gives its
whole library back: every Sheet column and every file a Title folder holds,
and a sheet that names only what is there.

| Term                               | Definition                                                                                                                                                                                                                                                                               | Aliases to avoid                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Round trip** (new)               | A library written to its **Library sheet**, Factory reset and rebuilt by one **Folder scan**: equal titles, fields and art, and the sheet the run's close writes byte for byte the sheet the scan read. Step 42's acceptance test.                                                       | restore, reimport, recovery               |
| **Layout read** (new)              | What a **Title folder** holds in each place of the **Folder layout**, as `readTitleFolder` reads it off the disk; the **Library sheet**'s path cells come from it (`layoutCells`).                                                                                                       | disk scan, folder index                   |
| **Path cells** (new)               | `PathCells`: where `backupRows` takes a row's `Video`, `Subtitles`, `Poster`, `Backdrop` and `Still` cells from, by **Layout place**: the Export's **File plan** or the Library sheet's **Layout read**. The Video cell's rule, `videoCell`, is `backupRows`' own: both answer it alike. | planner (the old unit's name), file cells |
| **Layout place** (new)             | One slot of the **Folder layout** a path cell names (`LayoutPlace`): a title's poster or backdrop, a Season poster, a Still, a track list, a video.                                                                                                                                      | slot (say place), location                |
| **File plan** (new)                | The Export's **Path cells** (`filePlan(include)`, `plannerFor` until log 59): each place spelled as the Export writes it, and the files planned into the **Export folder**.                                                                                                              | export plan, copy list                    |
| **Orphaned row** (new)             | A **Library sheet** row whose **Folder key** no **Title folder** in its Library folder holds; a **Folder scan** logs one Warning line per such title, _is in the sheet but has no folder, left out_, and the rewrite on close drops it.                                                  | stale row, ghost row, missing folder      |
| **Library sheet writer** (updated) | Since log 59, reads each recorded Title folder for its **Path cells**, never writes a **New folder**'s sheet, and writes nothing when the new bytes equal the file's.                                                                                                                    |                                           |
| **Show folder read** (updated)     | Since log 59, reads by `readSeasonFolders` and `numberShow`, the scan's own rules: a folder in a Title folder that is no **Season folder** passes in silence, as in the scan.                                                                                                            |                                           |
| **Layout warning** (updated)       | Since log 59, a Title folder whose Season folders all hold no video is `empty`, _holds no video or Season folder_.                                                                                                                                                                       |                                           |

## Rebuild edges

Design log 60: step 43, initiative `rebuild-edges`. A hand-kept sheet and a
growing folder reach the library whole and safely.

| Term                               | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Aliases to avoid                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Sheet dialect** (new)            | How a CSV sheet is spelled: its encoding (UTF-8, or cp1252 for bytes that are not UTF-8) and its separator (`,`, or `;` with the decimal comma), read off its bytes by `sheetDialect`. The **Sheet reader** decodes by it, and the **Library sheet writer** rewrites a sheet in the dialect it found, always UTF-8 behind a BOM, the dialect's own mark (`UTF8_BOM`). An xlsx has none.                                                                                                  | locale, CSV format, delimiter setting |
| **Unread cell** (new)              | A filled sheet cell the **Sheet reader** can't take: a number, date or Type that doesn't parse (or a Rating off its 0 to 10 scale), a Status or Favorite of neither list, a path cell that isn't contained (outside its row's Title folder, or not its kind), an Episode row's Synopsis. Read as blank and reported as one Warning line, `⚠ Heat (1995): Rating "8½" not read`, so the maintainer can fix it before the rewrite on close erases it. A `SheetSkip` of kind `unread-cell`. | invalid cell, parse error, bad value  |
| **Sheet reader** (updated)         | Since log 60, decodes by the **Sheet dialect**, reads a decimal comma, reads a path cell only when it is contained, reads the first of two rows for one title, and reports each skip (a titleless row, an **Unread cell**, a duplicate row) through `onSkip` as a `SheetSkip`, which both runs log as one Warning line by `skipLine`. An **Unread cell**'s column is one of the **Sheet columns**.                                                                                       |                                       |
| **Sheet writer** (updated)         | Since log 60, takes a separator (the decimal mark with it; `,` unless given, and always for an Export) and writes every row as wide as its header.                                                                                                                                                                                                                                                                                                                                       |                                       |
| **Library sheet writer** (updated) | Since log 60, keeps the sheet's **Sheet dialect** and never replaces a sheet on disk that the **Sheet reader** refuses.                                                                                                                                                                                                                                                                                                                                                                  |                                       |
| **Path cells** (updated)           | Since log 60, a path cell is read only when it is **contained**: relative, its first segment its row's **Folder key** (compared by `sameFolderKey`, so another Excel's casing reads), no empty, `.` or `..` segment, no `\` or `:`, and naming its kind (an image for Poster, Backdrop and Still, a subtitle for Subtitles). The Video cell is never read, so never checked.                                                                                                             |                                       |
| **Held video** (updated)           | Since log 60, the series add refuses a held episode video as the movie add does, `409 <Title> already plays this file.`, through `heldVideoRefusal`.                                                                                                                                                                                                                                                                                                                                     |                                       |
| **Language pool** (updated)        | Since log 60, `detectSubtitleLanguage` also reads each language's own name as its tag (`Nederlands`, `Español`, diacritics folded) and reads a two-letter region after a known code as the code (`pt-BR`, `en_GB`, `nl.be`).                                                                                                                                                                                                                                                             |                                       |

## Export round trip

Design log 61: step 44, initiative `export-round-trip`. An Export gives the
library back whole and never erases a newer record.

| Term                         | Definition                                                                                                                                                                                                                                                                                                                                                                                                                | Aliases to avoid       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **Export round trip** (new)  | An **Export** giving the library back whole: uploaded after a Factory reset, or its folders copied over a **Library folder** of videos and scanned, it brings back every title, renamed or not, with no **Problem**, and never erases a newer record a Library folder already holds. The **Round trip**'s twin for the Export (log 61).                                                                                   | restore, backup import |
| **Doubled place** (new)      | A **Layout place** two files or more fill in one **Title folder**: two posters or backdrops, two Season posters, two Stills for one **Episode tag**, two tracks of one language in one `Subtitles` folder. The **Layout read** reads the first by name order and the walk words one **Layout warning** for it, `⚠ Heat (1995) holds 2 posters, heat-1995-POSTER.png read`.                                                | duplicate, double art  |
| **Export** (updated)         | Since log 61, names each title's Title folder and `Folder` cell by its **Source folder**, as the **Library sheet** does (`sourceFoldersOf`); only a title in no Library folder is spelled `Title (Year)`. Two titles on one key, compared folded, are numbered with today's `⚠ Two titles share the folder …` line.                                                                                                       |                        |
| **Folder key** (updated)     | Since log 61, two keys are compared by `foldFolderKey`, NFC then lower case, so a folder named in NFD matches a row typed in NFC, and a path cell whose first segment is its row's key, folded, reaches the folder under the name on disk (`resolvePathCell`). A sheet or an Export still writes the folder's own bytes.                                                                                                  |                        |
| **Bulk import** (updated)    | Since log 61, an upload into a **Library folder** never scanned places it by that folder's own **Library sheet** first, as a **Folder scan** does; each cell the upload disagrees on is a **Sheet difference**, _Yours \| Spreadsheet_. A folder whose own sheet is the upload is not read twice. Still one run, one complete line, one review.                                                                           |                        |
| **Layout read** (updated)    | Since log 61, reads one track per language per `Subtitles` folder (a film's, each episode's `Subtitles/S01E01/`) and reports each **Doubled place** on the scan that holds it: a title's own poster and backdrop on the title, a Season poster, Still or episode track on its season.                                                                                                                                     |                        |
| **Next episode** (updated)   | Since log 61, a special (Season 0) is offered only when part-watched or when nothing outside Season 0 is left: the first part-watched, else the first unwatched outside Season 0, else the first outside it, else today's rule over the specials.                                                                                                                                                                         |                        |
| **Layout warning** (updated) | Since log 61, also one line per **Doubled place**, worded as the handoff's _Copy_ table: `⚠ Heat (1995) holds 2 posters, heat-1995-POSTER.png read`, `Season 1 holds 2 posters`, `S01E02 holds 2 Stills`, `holds 2 Dutch tracks, Dutch.srt read`; an episode's track line names its tag, `⚠ Tidewater (2018) S01E01 holds 2 Dutch tracks, Dutch.srt read`. Never a **Problem**; deleting the extras quiets the next scan. |                        |

## Welcome tune

Design log 62: step 45, initiative `welcome-tune`. The **Welcome splash**
gains a short synthesised tune in F, its notes on what the animation draws;
its score is `docs/handoff/handoff-welcome-tune/README.md`.

| Term                           | Definition                                                                                                                                                                                                                                                                                                                                   | Aliases to avoid                   |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Welcome tune** (new)         | The tune the **Welcome splash** plays on a **Cold start**: notes synthesised with Web Audio from a score in the code (`src/App/welcomeScore/`), timed off the welcome's one timeline (`src/App/welcomeTimeline/`). Two cues, the **Intro cue** and the **Closing chord**; silent where the window has no sound to give. No mute control yet. | jingle, intro music, startup sound |
| **Intro cue** (new)            | The **Welcome tune**'s notes with the **Welcome intro**: a pluck on each F's landing, one on each letter's rise, and a swell with the light's sweep, all died away by the intro's end. Not played under reduced motion.                                                                                                                      | intro sound, opening notes         |
| **Closing chord** (new)        | The **Welcome tune**'s F major chord, struck as the **Wordmark handoff** starts and left to ring under the arriving home; never played after a skip.                                                                                                                                                                                         | final chord, outro, sting          |
| **Welcome splash** (updated)   | As before, and plays the **Welcome tune** (log 62).                                                                                                                                                                                                                                                                                          |                                    |
| **Welcome hold** (updated)     | As before, and silent: the **Intro cue** has died away and the **Closing chord** waits for the handoff.                                                                                                                                                                                                                                      |                                    |
| **Wordmark handoff** (updated) | As before, and strikes the **Closing chord** at its start, the reduced handoff included.                                                                                                                                                                                                                                                     |                                    |

## Row view

Design log 63: step 46, initiative `row-view`. Either **Library tab** can be
browsed as one grid or as a row per genre, the household's choice per tab;
the handoff is `docs/handoff/handoff-row-view/README.md`.

| Term                        | Definition                                                                                                                                                                                                                                                                                                                                    | Aliases to avoid                      |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Row view** (new)          | How one **Library tab** is browsed, **All** or **By genre**: a household setting per tab (`movie-row-view`, `series-row-view`), Movies `By genre` and Series `All` until changed, and landed as those defaults when the settings read is refused. `RowView` over `ROW_VIEWS` in code. Never in the URL.                                       | layout, mode, display, grid view      |
| **All** (new)               | The **Row view** that draws a tab's titles in one **Library grid** under _All movies_ or _All series_ and its count line, after the Continue and **Favorites row**s. `'all'` in code.                                                                                                                                                         | grid mode, flat view                  |
| **By genre** (new)          | The **Row view** that draws a tab's titles as a **Genre row** per populated genre and the tab's **Other row** last, after the Continue and **Favorites row**s. `'genre'` in code.                                                                                                                                                             | rows mode, genre view, shelves        |
| **Row view switch** (new)   | The _View_ **Filter dropdown** last in the browse header's end slot, after Sort, setting the current tab's **Row view**. Writes no URL, draws no snackbar, not drawn until the settings read lands. `RowViewSwitch` in code.                                                                                                                  | view toggle, layout picker, view pill |
| **Other series row** (new)  | The Series tab's **Other row** under **By genre**, _Other series_: every series with no **Genre**, capped at 15, narrowed by a search, the rating and the sort and left out by a genre filter; its **View all** opens `/genre-less?tab=series`.                                                                                               | uncategorised series                  |
| **Browse home** (updated)   | Since log 63, draws each tab in its **Row view**: the Continue and **Favorites row**s, then **Genre rows** and the **Other row** (**By genre**) or the **Library grid** (**All**).                                                                                                                                                            |                                       |
| **Series tab** (updated)    | Since log 63, _All series_ is its **All** face, the default; **By genre** draws series **Genre rows** and the **Other series row** instead.                                                                                                                                                                                                   |                                       |
| **Genre page** (updated)    | Since log 63, also serves series under `?tab=series` (`/genre/:name?tab=series`, `/genre-less?tab=series`), reading the **Library tab** off its URL as the home does; its cards then open the series page, and its Back with no history lands on `/?tab=series`.                                                                              |                                       |
| **Other row** (updated)     | Since log 63, each tab has its own under **By genre**: _Other movies_ and the **Other series row**.                                                                                                                                                                                                                                           |                                       |
| **View all** (updated)      | Since log 63, a series **Genre row**'s opens the **Genre page** for series, the tab riding the link as `?tab=series` beside the **Carried sort**.                                                                                                                                                                                             |                                       |
| **Library grid** (updated)  | Since log 63, also the **All** face of both tabs, uncapped.                                                                                                                                                                                                                                                                                   |                                       |
| **Favorites row** (updated) | Since log 63, drawn in both **Row view**s of both tabs; under **All** it is derived from the grid, under **By genre** it comes with the rows, capped at 15 either way. A confirmed heart under **By genre**, on either tab, reloads the rows once every save has landed, so the shelf settles in the server's sort and cap (since issue 616). |                                       |

## Rescan a folder

Design log 64: step 47, initiative `rescan-a-folder`. The **Folder layout**'s
names are relaxed so _Scan all folders_ finds what the household names the
way they read it: the year optional, `Season 1` as good as `Season 01`. The
layout handoff `docs/handoff/handoff-folder-layout/README.md` is amended.

| Term                         | Definition                                                                                                                                                                                                                                                                                                                                                          | Aliases to avoid             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| **Season folder name** (new) | The name of the folder a held season's episodes lie in, read off the first segment of an episode's **Source file** (`Season 1`) by `seasonFolderOf`, else spelled `Season 01` by `spellSeasonFolder`. What the **Layout fill** and an **Export** write a season's art and tracks into, so FamilyFlix never makes a second spelling beside the household's.          | season dir, canonical season |
| **Title folder** (updated)   | Since log 64, any folder directly in a Library folder's root that is not `Meta/`, an **Export folder** or a system folder; its name need not carry a year. A film or a series by what it holds, as before.                                                                                                                                                          |                              |
| **Folder key** (updated)     | Since log 64, every Title folder's name is one: `folderKeyOf` always answers, reading a trailing ` (YYYY)` as the year (a range, ` (2022–)`, its first year) and any other name as the title itself, year `null`. No title is guessed. `spellFolderKey(title, null)` spells the bare title.                                                                         |                              |
| **Season folder** (updated)  | Since log 64, `Season N` with any number of digits, case folded: `Season 1`, `Season 01` and `Season 001` are season 1, `Season 0` or `Season 00` the specials. `Seizoen`, `S01` and `Specials` are still not read.                                                                                                                                                 |                              |
| **Layout warning** (updated) | Since log 64, a folder is never left out for its name; only `empty` and `mixed` folders and the root's loose videos are, and two Season folders of one number warn as a **Doubled place**, `⚠ Death Note holds 2 Season 1 folders, Season 01 read`.                                                                                                                 |                              |
| **Doubled place** (updated)  | Since log 64, also two **Season folders** of one number in one series; the first by name order holding a video is read (the first by name order when none does) and the others passed, never merged, so an empty `Season 01/` never hides a `Season 1/` beside it.                                                                                                  |                              |
| **Match** (updated)          | Since log 64, a **Sheet row** with a year whose **Folder key** no Title folder holds is matched by its title alone, folded, so a hand-made `Heat`, `1995` row with no `Folder` cell finds `Heat/`; the spelled key always wins when its folder exists, and the outcomes (`ambiguous`, `no-folder`, `no-video`) are the same. A row without a year gets no fallback. | title match, fuzzy match     |
| **Export** (updated)         | Since log 64, a title in no Library folder is spelled by `spellFolderKey`, the bare title for a `null` year (never `Heat ()`), and every season-scoped file goes under its **Season folder name**, so a show held from `Death Note/Season 1/` exports `Death Note/Season 1/`.                                                                                       |                              |

## Show folder title

Design log 65: step 48, initiative `show-folder-title`. The movie form's
**Show folder pick** reads a picked folder's name the way a scan does, by its
**Folder key**, and fills the year as well as the title. The prototype
comment in `docs/handoff/feat.MovieForm.dc.html` is amended.

| Term                           | Definition                                                                                                                                                                                                                              | Aliases to avoid               |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| **Show folder read** (updated) | Since log 65, answers the picked folder's **Folder key** (`folderKeyOf` on the Show folder's name) as `title` and `year`, never a guess: `Severance (2022–)/` reads _Severance_, 2022, and `Severance.S01.1080p/` reads as named.       | title guess (for the folder's) |
| **Show folder pick** (updated) | Since log 65, fills the form's title and its year from the read's Folder key, each only when empty or still what the earlier pick filled (`prefillFolderKey`); a typed title or year always stays, and a yearless folder fills no year. |                                |
| **Title guess** (updated)      | Since log 65, only `titleFromFilename`'s, off a picked video's file name; a picked folder's name is read as its **Folder key**, and the server's `titleGuess` is retired.                                                               | folder guess                   |

## Missing videos

Design log 66: step 49, initiative `missing-videos`. A scan lists what is no
longer on disk for the household to keep or take out, and names every folder
the **Folder layout** turns away in its review. The ProblemRow prototype
`docs/handoff/mol.ProblemRow.dc.html` is amended.

| Term                         | Definition                                                                                                                                                                                                                                                                                                                                    | Aliases to avoid                            |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **Missing check** (new)      | The last pass of every run that walks **Library folders** (both scans and a sheet import), after its imports: each held title of a folder the run read whose video, or one of whose episodes' videos, is a **Missing video** is filed as one `missing` **Problem**, with one Warning line. A title **Found again** in the run is not missing. | removal pass, cleanup, prune, orphan sweep  |
| **Take out** (new)           | The `missing` row's press, _Take out of library_ or _Take out 3 episodes_: a **Delete** of what is missing (the film, the whole series, or the gone episodes' rows) with the managed files best-effort, no confirm, and no **Left-out video** recorded, so a file put back returns on the next scan. `takeOutMissing` in code.                | remove, delete missing, purge, clean up     |
| **Off-layout folder** (new)  | A root folder of a **Library folder** that the **Folder layout** turns away, `empty` or `mixed` (`LeftOutReason`): one **Layout warning** and one hard `off-layout` **Problem** per run, titled by its name, settled only by _Skip_ or by fixing it on disk. `LayoutWalk.offLayout` in code.                                                  | invalid folder, bad folder, left-out folder |
| **Missing video** (updated)  | Since log 66, a held episode's video too, for the **Missing check**; the **Missing video** rule and **Found again** stay films only.                                                                                                                                                                                                          |                                             |
| **Problem** (updated)        | Since log 66, two more kinds: `off-layout` (hard, an **Off-layout folder**, _Skip_ only) and `missing` (soft, a held title the **Missing check** found gone, settled by **Take out** or _Skip_). Neither has _Resolve_.                                                                                                                       |                                             |
| **Layout warning** (updated) | Since log 66, an `empty` or `mixed` folder's line is also an **Off-layout folder** Problem in the run's review; the root's loose videos and a **Doubled place** stay warnings only.                                                                                                                                                           |                                             |

## Export paths

Design log 67: step 50, initiative `export-paths`. An Export of a library
whose titles lie a level deeper than their Library folder's root still gives
the library back whole, its art included; a sheet's paths read the same on
every platform. No prototype is amended.

| Term                            | Definition                                                                                                                                                                                                                                                        | Aliases to avoid                       |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **Folder path** (new)           | A sheet row's `Folder` cell read as a path, `\` read as `/`, its segments joined by `/` (`Movies/Guardians of the Galaxy`); its last segment is the row's **Folder key**, and every path cell of the row lies under it. `SheetRow.folderPath` in code.            | folder cell, parent path, full key     |
| **Sheet root** (new)            | The folder a sheet's path cells are joined to when its Title folder holds no such file: the folder holding the sheet's `Meta/` folder, else the sheet's own folder; an Export's sheet's is its **Export folder**. `sheetRootOf` in code.                          | export root, base folder, sheet folder |
| **Source folder** (updated)     | Since log 67, always spelled with `/` (`sourceFolderOf`, its own unit), as a **Source file** is; a value stored with `\` before it is left as it is, every reader splitting on both.                                                                              |                                        |
| **Folder key** (updated)        | Since log 67, the last segment of a **Folder path**: a sheet writes a title's Title folder's own name (`titleFolderName`, the Source folder's last segment), and a row whose cell names the folder under a parent segment is matched by that last segment.        |                                        |
| **Sheet columns** (updated)     | Since log 67, a path cell lies under its row's **Folder path**, `\` read as `/`; its file is looked for in the matched **Title folder** first, then under the **Sheet root**. The Library sheet writes each cell relative to the folder holding its Title folder. |                                        |
| **Export round trip** (updated) | Since log 67, for any library shape: an Export is written flat in the **Folder layout**, one Title folder per title by its own name, and its art comes back from its sheet uploaded out of its `Meta/` folder, through the **Sheet root**.                        |                                        |
| **Resolve** (updated)           | Since log 67, in the shell a picked video lying under a **Library folder** travels as its path, a **Found file** placed by the run's **Import mode**, so a Link run links it; a pick under none, or in a browser, is uploaded and copied.                         |                                        |

## Resolve cells

Design log 68: issue 650, initiative `resolve-cells`. A `no-folder` row's
Resolve opens with the art its row's path cells name under the **Sheet
root**. No prototype is amended.

| Term                     | Definition                                                                                                                                                                                                                                                   | Aliases to avoid |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| **Resolve** (updated)    | Since log 68, a `no-folder` row's Resolve opens with its `Poster` cell's file in the poster slot and each `Subtitles` cell's file as a track, each a **Found file** looked for under the run's **Sheet root**; the backdrop is not drawn, so it is not read. |                  |
| **Found file** (updated) | Since log 68, a **Resolve** copies a found poster or track from under the **Current run**'s Library folders or its **Sheet root**; a found video only from under its Library folders.                                                                        |                  |

## Silent waits

Design log 69: step 51, initiative `silent-waits`. Every press that waits on
the server locks at once and, under **Loader timing**, says it is working, in
a face the loading-states handoff already draws. No prototype is amended.

| Term                        | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                | Aliases to avoid                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **Silent wait** (new)       | A press that waits on the server with nothing drawn and can be pressed again; what step 51's audit lists and log 69 removes.                                                                                                                                                                                                                                                                                                              | dead click, unresponsive button, lag   |
| **Busy row** (new)          | A row or card whose press is past `idle`: from `waiting`, `inert` and `aria-busy`, its controls keeping their faces, and it refuses a press while locked, as a **Busy button** does (`useBusyRow`); once **Shown**, at opacity .75 with an 18px `inline` **Logo loader** and its _-ing_ label in its status slot (the handoff's _Inside a row_). A **Decision row**, a review's **Problem** row, a **Folder row** or a **Season choice**. | dimmed row, loading row, row spinner   |
| **Row phase** (new)         | A row's own **Busy phase**, `rowPhase(id)` on the hook that owns its request (`useEnrichmentRun`, `useImportRun`, `useLibraryFolders`), timed per key by `useDelayedBusyByKey`; a bulk press covers every row it acts on with that hook's `cover`, handing each `waiting`, so it is locked and its button alone draws the loader.                                                                                                         | row loading flag, pending ids          |
| **Form skeleton** (new)     | The **Skeleton** of the **Movie form**, `LoadingForm`, drawn at once while a job naming a record (an edit, a series edit, a **Resolve**) reads it: **Skeleton** blocks in the form's own frame for its heading, fields and Files card, and no save, so nothing is added twice or typed over; announced once as _Loading movie_ or _Loading series_.                                                                                       | blank form, loading form, form spinner |
| **Loader timing** (updated) | Since log 69 stated once as `onLoaderTiming` beside `useDelayedBusy`, which it and its keyed sibling `useDelayedBusyByKey` both call.                                                                                                                                                                                                                                                                                                     |                                        |

## Video quality

Design log 70: step 52, initiative `video-quality`. Every movie and episode
carries the rung of the **Quality ladder** its video's frame is on, measured
by ffprobe with its runtime, and every **Poster card** can show it.

| Term                       | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Aliases to avoid                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| **Video quality** (new)    | The rung of the **Quality ladder** a movie's or an episode's video is on, read from its frame by **Nominal height**; `videoQuality`, `video_quality`, `NULL` for a file nothing could probe. A **Library sheet**'s _Quality_ column carries it; an import reads that column (or _Resolution_) only where the probe answers none.                                                                                                                                   | resolution, definition, res, format   |
| **Quality ladder** (new)   | The five rungs, best first: `4K`, `1080p`, `720p`, `480p`, `SD`; `VIDEO_QUALITIES`, the one statement of their order.                                                                                                                                                                                                                                                                                                                                              | quality levels, tiers                 |
| **Nominal height** (new)   | The larger of a frame's height and its width × 9/16, so a widescreen `1920x800` is 1080; its rung is the first whose floor (1620, 900, 600, 420) it reaches, `SD` below.                                                                                                                                                                                                                                                                                           | real height, vertical resolution      |
| **Series quality** (new)   | The **Video quality** most of a series' measured episodes are on, a tie going to the better rung; derived on every read, never stored, `NULL` when no episode is measured.                                                                                                                                                                                                                                                                                         | best episode, show resolution         |
| **Quality tag** (new)      | A title's **Video quality** drawn as a `prim.MetaTag` at the end of its **Poster card**'s Star row, while _Show video quality_ is on.                                                                                                                                                                                                                                                                                                                              | badge, quality badge, chip, label     |
| **Video facts** (new)      | What `derivedVideoFacts` reads from one probe of a video for its row: its runtime in minutes and its **Video quality**; it never throws.                                                                                                                                                                                                                                                                                                                           | derived runtime (retired), media info |
| **Quality sweep** (new)    | The server's background pass after it starts, on every start: each held movie and episode with no **Video quality** whose video is there, probed one at a time by `derivedVideoFacts`, the saves' rule, its quality alone written; stopped by the **Ordered shutdown**.                                                                                                                                                                                            | backfill, rescan, migration           |
| **Quality filter** (new)   | The browse header's _Quality_ pill: a minimum rung (`?quality=`, `minQuality`), keeping titles at or above it, drawn only while _Show video quality_ is on, and while it is off a `?quality=` in the URL is read past, never rewritten (`honouredLibraryQuery`); a title with no quality is kept only by _All qualities_. Its pill offers `QUALITY_CUTOFFS`, the ladder without SD, and the client reads only those (`parseMinQuality`); the route takes any rung. | resolution filter, HD filter          |
| **Card preferences** (new) | What every **Poster card** is mapped under, `{ tmdbRatings, qualityTags }` (since log 83 also `halfStarBands`): _Fill in ratings from TMDB_ deciding its **Shown rating** and _Show video quality_ its **Quality tag**, each on only once the settings read has landed on; `useCardPreferences`, read from `useTmdbRatings` and `useQualityTags`.                                                                                                                  | card flags, display options           |

## Busy overlay

Design log 71: step 53, initiative `busy-overlay`. A loader never moves what is
around it: a **Busy row** draws its loader over itself, a **Busy button** keeps
one width, a **Dialog loader** keeps its dialog's size. The loading-states
handoff is amended (row 3, row 5, timing rule 1).

| Term                        | Definition                                                                                                                                                                                                                                                                | Aliases to avoid                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Busy overlay** (new)      | The face a **Busy row** draws once **Shown**, `components/BusyOverlay/`: a scrim, `bg` at .55 under a 4px blur, over the whole row or card, the 18px `inline` **Logo loader** and its _-ing_ label centred on it, the row laid out under it as at `idle`.                 | row spinner, dim, loading mask, blur card |
| **Busy row** (updated)      | Since log 71, once **Shown** it draws its **Busy overlay** over itself; its status slot keeps its dot, line or caption, and nothing in it moves. No longer dimmed to .75. Its lock is unchanged.                                                                          |                                           |
| **Busy button** (updated)   | Since log 71 as wide as the wider of its label and its **Busy label** at every phase, both laid out in one cell, so going **Shown** never resizes it; no measured `min-width`.                                                                                            |                                           |
| **Dialog loader** (updated) | Since log 71 drawn inside the dialog's own card (`Modal`'s `loader`) over its idle face, which stays laid out but hidden, so the card keeps its size and is never remounted; no longer a **Bare modal** of its own. A failure shows the idle face again in the same card. |                                           |
| **Modal** (updated)         | Since log 71 it takes `loader`, the **Dialog loader**'s label. Given, the card is `aria-busy` and focused, its idle face laid out but hidden, the **Dialog loader** drawn over it, the card never remounted.                                                              |                                           |
| **Layout shift** (new)      | Anything around a loader moving as it appears or goes: what log 71 rules out for every action loader. A **Skeleton** giving way to its page is a read landing, not a layout shift of a loader.                                                                            | jump, reflow, jank                        |

## Seamless art

Design log 72: step 54, initiative `seamless-art`. A detail page opens whole,
backdrop included: art is kept at screen size, fitted where it is written and,
once, where it is held; a Poster card warms its backdrop before it is opened.

| Term                          | Definition                                                                                                                                                                                                                                                                                             | Aliases to avoid                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| **Art box** (new)             | The widest a stored picture is kept, read off its own shape (`media/artBox/`): a landscape one (a **Backdrop**, a **Still**) 1920px, a portrait one (a **Poster**, a **Season poster**) 780px; never enlarged, the height following.                                                                   | max size, resolution cap            |
| **Picture size** (new)        | A stored picture's width and height, read off its JPEG, PNG or WebP header (`media/pictureSize/`); none for a header it cannot read, and such a picture is kept as given. Not a **Video quality**, which is a rung.                                                                                    | dimensions, frame size (ffprobe's)  |
| **Art fit** (new)             | Bringing a picture within its **Art box** in its own format, through the **Playback component** (`Playback.fitArt`, argv from `fitArgs`): what every image write into the **Managed media directory** does to a picture over its box. With no component, or any failure, the picture is kept as it is. | shrink, resize, compress, thumbnail |
| **Fit budget** (new)          | How long one **Art fit** may take: 10 s; when it runs out the process is killed and the picture is kept as it is.                                                                                                                                                                                      | timeout (in prose)                  |
| **Art sweep** (new)           | The server's background pass on every start, beside the **Quality sweep**: each held image the rows name, over its **Art box**, fitted in place one at a time, offline, the Managed copy only; stopped by the **Ordered shutdown**. A fitted picture is never asked again.                             | backfill, migration, re-download    |
| **Warm start** (new)          | A **Detail backdrop** fetched and decoded before its page opens: on a **Poster card**'s pointer enter or focus (`onWarm`), through `warmArt`, the last 8 held decoded.                                                                                                                                 | prefetch, preload (in prose)        |
| **Detail backdrop** (updated) | Since log 72 its url is drawn only once decoded (`useDecodedArt`): warm, in the page's first paint; cold, the **Gradient fallback** first, then the whole backdrop in one frame. Still no motion.                                                                                                      |                                     |

## Header fit

Design log 73: step 55, initiative `header-fit`. Every filter pill and the
Settings button stay on screen at every window width: the **Row view** is
chosen from the Genre dropdown, the **Quality filter** is gone, and the
**Header end** wraps whole; the handoff is
`docs/handoff/handoff-header-fit/README.md`.

| Term                          | Definition                                                                                                                                                                                                                        | Aliases to avoid                          |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Header end** (new)          | `MainLayout`'s `headerEnd` slot and the Settings button as one unit (`HeaderEnd`): never split, never shrunk, at the right of the header's first line while it fits, else moved whole to a second line, right-aligned.            | overflow, toolbar, filter bar, right side |
| **View rows** (new)           | The Genre dropdown's first two rows, _All Genres_ (**By genre**) and the tab's _All_ row, _All movies_ or _All series_ (**All**): choosing one takes `?genre=` off and sets the tab's **Row view**. Each carries the tab's total. | view options, layout rows, Show no genre  |
| **Row view** (updated)        | Since log 73, chosen from the **View rows** of the Genre dropdown; a genre chosen there leaves it as it is.                                                                                                                       |                                           |
| **All** (updated)             | Since log 73, its **View row** reads the heading it draws, _All movies_ or _All series_ (`allTitlesLabel`).                                                                                                                       |                                           |
| **Header slot** (updated)     | Since log 73, `MainLayout`'s `headerEnd` is drawn inside the **Header end**, beside the Settings button.                                                                                                                          |                                           |
| **Quality tag** (updated)     | Since log 73, _Show video quality_ turns the tag on or off and nothing else: there is no filter by quality.                                                                                                                       |                                           |
| **Row view switch** (retired) | **Retired** by log 73 for the **View rows**. Was: the _View_ **Filter dropdown** after Sort (`RowViewSwitch`, `rowViewOptions`), setting the current tab's **Row view**.                                                          |                                           |
| **Quality filter** (retired)  | **Retired** by log 73, end to end: no pill, no `?quality=`, no `minQuality`. A held `?quality=` is read past as any unknown parameter. Was: the _Quality_ pill, a minimum rung keeping titles at or above it.                     |                                           |

## Sheet in sight

Design log 74: step 56, initiative `sheet-in-sight`. The **Meta folder** is
named `_meta/`, so it heads a Library folder in Explorer, and the maintainer
is told what the **Library sheet** brings back where a folder comes in and
in the **Reset dialog**; the handoff is
`docs/handoff/handoff-sheet-in-sight/README.md`.

| Term                         | Definition                                                                                                                                                                                                                                                         | Aliases to avoid                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| **Old Meta folder** (new)    | `Meta/`, the **Meta folder**'s name before log 74, in a Library folder or an Export written before it: read as the Meta folder is, `_meta/` first when both are there, until the **Meta move**. `OLD_META_FOLDER` in code.                                         | legacy folder, Meta (bare), old sheet    |
| **Meta move** (new)          | The **Library sheet writer**'s one rename of a Library folder's **Old Meta folder** to `_meta/`, whole, before a write, when `_meta` is not there; refused (a sheet open in Excel), the sheet is written where it lies and the move tried again at the next write. | migration, upgrade, rename step, cleanup |
| **Sheet note** (new)         | The paragraph after the folder-first rule in _What the scanner accepts_ (`FolderShapes`) saying FamilyFlix keeps `_meta\familyflix-library.csv` in each folder and reads it first, so a scan after a reset brings every title back.                                | sheet hint, sheet banner, sheet tip      |
| **Meta folder** (updated)    | Since log 74, `_meta/` (`META_FOLDER`), lowercase behind an underscore so it sorts first in Explorer; either it or the **Old Meta folder** is passed in silence and read for the sheet (`isMetaFolder`).                                                           |                                          |
| **Library sheet** (updated)  | Since log 74, `_meta/familyflix-library.csv`; named in the **Sheet note** and the **Reset dialog**.                                                                                                                                                                |                                          |
| **Library folder** (updated) | Since log 74, its **Meta folder** is `_meta/`; the **Meta move** is the one rename FamilyFlix makes in it.                                                                                                                                                         |                                          |
| **Export folder** (updated)  | Since log 74, its sheet lies in `_meta/`; a folder holding either `_meta/` or `Meta/` is an Export folder to the walk.                                                                                                                                             |                                          |
| **Export file** (updated)    | Since log 74, in the Export folder's `_meta/`.                                                                                                                                                                                                                     |                                          |
| **Sheet root** (updated)     | Since log 74, the folder above a sheet lying in `_meta/` or `Meta/`.                                                                                                                                                                                               |                                          |
| **Title folder** (updated)   | Since log 74, any root folder that is not `_meta/`, `Meta/`, an **Export folder** or a system folder.                                                                                                                                                              |                                          |
| **Reset dialog** (updated)   | Since log 74, _What stays_ lists the Library sheet second: _Each library folder’s \_meta sheet: scanning the folder again brings its titles back as they were (delete \_meta first to start clean)_.                                                               |                                          |

## Poster pick

Design log 75: step 57, initiative `poster-pick`. A title added linked with
no art of its own has no **Media folder**, so a Sync stored none of its
images and a **Season choice** was refused; the Sync now reserves the folder
when art first needs one, and a refused pick says so on its card. The
handoff is `docs/handoff/handoff-poster-pick/README.md`.

| Term                        | Definition                                                                                                                                                                                                                             | Aliases to avoid                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Late reserve** (new)      | A **Media folder** reserved by a title's name and year and recorded the first time a **Sync** or a **Season choice** has an image in hand for a title whose recorded folder is missing or gone; at most once per pass (`lateReserve`). | art folder, lazy folder, fallback folder  |
| **Poster refusal** (new)    | The line _That poster wasn’t saved. Try again._ on a **Season choice**'s card after a refused press, once its Busy phase is `idle`, until that season's next press; no choice reads pressed while it is drawn (`seasonRefused`).       | error snackbar, pick error, failure toast |
| **Media folder** (updated)  | Since log 75, also recorded by a **Late reserve**, so every title holding art has one, a linked one included.                                                                                                                          |                                           |
| **Series folder** (updated) | Since log 75, a linked show added with no art gets its Series folder from the **Late reserve** at its first Sync, as log 41 meant.                                                                                                     |                                           |
| **Season choice** (updated) | Since log 75, a press on a show with no Media folder lands through the **Late reserve**; a refused press draws the **Poster refusal**; `404` means only that no single-series run holds the season.                                    |                                           |

## Whole add

Design log 76: step 58, initiative `whole-add`. **Add a title** gives the
same complete title a **Folder scan** gives: a Backdrop slot, the art and
tracks the picked folder holds, and Stills for a show no Sync reaches. The
handoff is `docs/handoff/handoff-whole-add/README.md`.

| Term                           | Definition                                                                                                                                                                                                                                                                                                                                    | Aliases to avoid                       |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **Folder art** (new)           | The poster, backdrop, **Season posters** and **Stills** a **Show folder read** or a **Film folder read** found, filling the form's empty slots as **Found files** and copied in on save, never over a file picked by hand (`FolderArt`).                                                                                                      | picked art, scanned art, folder images |
| **Film folder read** (new)     | What the server answers for a movie video picked on a shell add (`FilmFolderRead`, `GET /api/film-folder`, `import-export/readFilmFolder/`): the poster, backdrop and tracks of the video's **Title folder** when it reads as a film holding that video, else none.                                                                           | movie folder scan, title folder read   |
| **Frame fill** (new)           | The background pass a series add or edit starts after it answers (since #724 also a **Folder scan**, per show it imports or joins, and a **Series Resolve**) (`enrichment/createFrameFill/`): a **Frame still** for each **Episode** holding no **Still**, one take at a time, through the **Late reserve**; nothing drawn while it runs.     | still job, thumbnail pass, frame sync  |
| **Show folder read** (updated) | Since log 76, also the show's poster and backdrop, each Season poster and each episode's Still, read by the scan's own readers (`readTitleArt`, `readSeasonFolder`).                                                                                                                                                                          |                                        |
| **Show folder pick** (updated) | Since log 76, its **Folder art** fills the Poster, Backdrop, Season poster and Still slots too; the Show folder row's ✕ takes back every slot still holding it.                                                                                                                                                                               |                                        |
| **Found file** (updated)       | Since log 76, also an image: a poster, backdrop, Season poster or Still an add names by its absolute path (`FoundKind` `'image'`), and a movie add's found track; always copied in, never linked.                                                                                                                                             |                                        |
| **Frame still** (updated)      | Since log 76, also taken by the **Frame fill** after a series add or edit, by the one `takeFrameStill` the Sync uses, so a show with no TMDB key gets its Stills.                                                                                                                                                                             |                                        |
| **Backdrop** (updated)         | Since log 76, also picked by hand in the form's **Backdrop** slot, under Poster, on the add, the edit and (since #725) a Resolve of both kinds; a Resolve prefills it with the found backdrop as a **Found file**, a `no-folder` row's with the file its `Backdrop` cell names under the **Sheet root**.                                      |                                        |
| **Copy-in** (updated)          | Since log 76, also an add's **Folder art**: `copyFoundArt` and `copyFoundEpisodes` copy each found image into the title's **Media folder**.                                                                                                                                                                                                   |                                        |
| **Superseded file** (updated)  | Since #726, every **Stored path** a movie edit lets go, as the series edit already did: the old row's Stored video, Poster, Backdrop or track that the saved row no longer points at is unlinked after the commit, whether replaced, emptied or detached. A path the saved row still holds is never removed, and a **Linked video** never is. |

## Instant posters

Design log 77: step 59, initiative `instant-posters`. Every **Poster card**
in view paints with its poster on the overview's first open and on Back: a
portrait picture is kept at 600 wide through the one **Art fit** path, and a
card asks for its poster only once it nears the viewport.

| Term                      | Definition                                                                                                                                                                                                                            | Aliases to avoid                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| **Lazy poster** (new)     | A **Poster card**'s poster asked for only once the card nears the viewport, along the page or its row (`Artwork`'s `lazy`, `loading="lazy"`); the detail poster, the **Continue card** and the **Season card** are never lazy.        | deferred image, virtualized card |
| **Art box** (updated)     | Since log 77, a portrait picture (a **Poster**, a **Season poster**) is kept at most 600px wide, the 300px detail poster frame at 2x; the **Art sweep** refits a held one over it once, offline. A landscape picture stays at 1920px. |                                  |
| **Poster card** (updated) | Since log 77, its poster is a **Lazy poster**; nothing it draws changes.                                                                                                                                                              |                                  |

## Reset round trip

Design log 78: step 60, initiative `reset-round-trip`. After a **Factory
reset**, linking the Library folders again and importing their sheets gives
back the library as it was, art included: the **Layout fill** follows every
storage change, so no write path, a Decision's pick first among them, can
leave a **Title folder** without the art FamilyFlix holds for it.

| Term                            | Definition                                                                                                                                                                                                                                                                                                                                                                                     | Aliases to avoid                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Reset round trip** (new)      | A library Synced, a Decision settled in review, Factory reset, its Library folders linked and scanned again: the same titles, fields and art come back. Proved by `routes.resetRoundTrip.test.ts` through the real router; the **Round trip** (log 59) is its sheet-and-folder half.                                                                                                           | restore test, recovery, reimport     |
| **Touched fill** (new)          | A **Layout fill** run for a title a storage write touched: `LayoutFill.touch(titleIds)` from `LibraryStorage.onChange`, each title filled `LAYOUT_FILL_DELAY_MS` (3000) after the last touch, logging nowhere. The Sync's, scan's and save's own fills still run and log their `↓` lines; a touched fill then finds every slot filled.                                                         | auto fill, art sync, background fill |
| **Layout fill** (updated)       | Since log 78, also run as a **Touched fill** after any write that touches a title, not only after an add, an edit, a scan and each title's Sync; a fill that writes a file touches its folder's **Library sheet**. It still only ever adds.                                                                                                                                                    |                                      |
| **Library change** (new)        | What `LibraryStorage.onChange` tells its listeners about one write: the **Library folders** it touched and, since log 78, the titles (`(folderIds, titleIds)`); an episode's write names its series. The Library sheet writer takes the folders, the Layout fill the titles.                                                                                                                   | change event, dirty set              |
| **Ordered shutdown** (updated)  | Since log 78, flushes the **Layout fill** before the **Library sheet**, so a pending Touched fill and the sheet touch it makes are both written.                                                                                                                                                                                                                                               |                                      |
| **Sheet resume point** (new)    | What a Status cell reading `In progress` imports as: a resume position of 1 second, not watched, so the title derives **In-progress**, sits last in Continue watching (no `last_watched_at` is invented) and plays from the start. Carried wherever a row's Watched is; a held title takes it only when Unwatched with no resume position. The **Sheet columns** stay 22 (log 78 Q9, amended). | fake resume, placeholder position    |
| **Replaced art** (new, planned) | Step 62: art chosen again after the Layout fill wrote the first, a **Season poster** re-chosen in a Sync's review, reaching its slot in the Title folder. Not built: the fill only adds, so today the first one stays and a reset brings it back.                                                                                                                                              | overwrite, art refresh               |

## Replaced art

Design log 79: step 61, initiative `replaced-art`. Art chosen again in
FamilyFlix reaches its slot in the **Title folder**, so the folder mirrors
what the library holds and a **Factory reset** brings back the chosen art;
a file the household put there, or changed after FamilyFlix wrote it, is
never replaced.

| Term                       | Definition                                                                                                                                                                                                                                                                                                                                                                                     | Aliases to avoid                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Replaced art** (updated) | Step 61 (was planned as 62): a poster, backdrop, **Season poster** or `tmdb`/`picked` **Still** chosen again replacing the file in its slot, only when the slot's file has a **Fill record**, its **File stamp** still matches, and the held art's source does not. Written beside under a temporary name, then renamed; a new extension removes the old file. Logged as an ordinary `↓` line. | overwrite, art refresh, art sync      |
| **Fill record** (new)      | One `fill_records` row, owned by `library/`: an art file the **Layout fill** wrote, by its **Library folder** and its path in it, with the **Stored path** it was copied from and two **File stamps**, the source's and the written file's. Recording tells no **Library change**; erased by a Factory reset; a file with none is the household's.                                             | write log, manifest, ownership marker |
| **File stamp** (new)       | A file's size and `mtimeMs`, what says it is unchanged since it was recorded (`FileStamp`); a stored file's is read through `Media.storedStamp`. Never a content hash.                                                                                                                                                                                                                         | hash, checksum, fingerprint           |
| **Layout fill** (updated)  | Since log 79, also replaces an art file it wrote whose **Fill record** shows it unchanged when the held art has changed; it records every art file it writes. It still never removes a file for a cleared art, and still only adds tracks.                                                                                                                                                     |                                       |

## Second genre

Design log 80: step 62, initiative `second-genre`. On a **Genre page**, a
_Then_ pill keeps the titles whose genres begin with the page's **Genre**
and the pick, so Horror then Comedy finds a horror film with some comedy and
leaves out a comedy with some horror; a second _Then_ picks a third. Movies
and series alike.

| Term                       | Definition                                                                                                                                                                                                                                                                   | Aliases to avoid                        |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| **Genre order** (new)      | The order a title's **Genres** are held in (`position` in `movie_genres` and `series_genres`): TMDB's after a Sync, the Genres cell's after a sheet import, press order in the **Movie form**. Read by rank, never by the literal `position`. The sheet is the hand reorder. | genre weight, genre priority, ranking   |
| **Lead genre** (new)       | A title's first **Genre** in its **Genre order**: what the title is, for a **Genre chain**.                                                                                                                                                                                  | main genre, primary genre               |
| **Second genre** (new)     | A title's **Genre** at rank 1 in its **Genre order**; on a **Genre page**, the genre the first **Then pill** picks (`GenreQuery.second`, `?second=`).                                                                                                                        | sub-genre, secondary genre, other genre |
| **Third genre** (new)      | A title's **Genre** at rank 2; the second **Then pill**'s pick (`GenreQuery.third`, `?third=`), never without a **Second genre**, and cleared when it changes.                                                                                                               | tertiary genre                          |
| **Genre chain** (new)      | The page's **Genre** and its picks, in order (`Horror, then Comedy`): a title is in it when its **Genre order** begins with them. `genreChain` on the browse queries; `genreChainLabel` words it.                                                                            | genre path, genre combo, genre AND      |
| **Then pill** (new)        | A **Genre header** `FilterDropdown` captioned _Then_, valued _Any_ or a genre, offering _Any_ then the **Next genres**. Drawn only once its read lands and with something to offer; none in the `other` mode.                                                                | second genre filter, sub-filter         |
| **Next genres** (new)      | The genres found at the next rank among the titles in a **Genre chain**, with counts, busiest first: what a **Then pill** offers, from `GET /api/genre/:name/next` (series: `/series/genre/:name/next`). Unfiltered by the search.                                           | follow-up genres, child genres          |
| **Genre query** (updated)  | Since log 80, also the **Second genre** and **Third genre** picked: `?q=&sort=&second=&third=`, each omitted when unset.                                                                                                                                                     |                                         |
| **Genre header** (updated) | Since log 80, up to two **Then pills** between the **Search bar** and the Sort pill.                                                                                                                                                                                         |

## Genre pick

Issue 758, initiative `genre-pick`, decided in a grill-me held without a
design log. A genre picked in the **Browse home**'s Genre pill opens its
**Genre page**, as its row's **View all** does; the pill is the easy way
there.

| Term                       | Definition                                                                                                                                                                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Genre pick** (new)       | A genre chosen in the Genre **Filter dropdown** on the **Browse home**: it opens that genre's **Genre page** (`genrePath`, `?tab=series` on the Series tab) with the **Carried sort** alone, in either **Row view**. |
| **Genre filter** (updated) | Since issue 758 nothing writes it: a **Genre pick** opens the **Genre page** instead. A `?genre=` already in a home URL still narrows the home; its removal is issue 759.                                            |

## Genre with

Issue 760, initiative `genre-with`, amending design log 80 Q5. The **Then
pills** are captioned in words a parent reads as one phrase:
`Horror with: Comedy` then `and: Mystery`.

| Term                      | Definition                                                                                                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Then pill** (updated)   | Since issue 760 captioned not _Then_ but, on the first, the page's **Genre** then _with_ (`Horror with`, `Science Fiction with`), and on the second _and_. The caption is its accessible name. The control keeps its name in code and docs. |
| **Genre chain** (updated) | Since issue 760 worded as the pills read it, `Horror with Comedy and Drama` (`genreChainLabel`), in the grid's empty states.                                                                                                                |

## Genre header fit

Issue 761, initiative `genre-header-fit`: log 73's **Header fit** brought to
the **Genre header**, after the width check on issue 760.

| Term                       | Definition                                                                                                                                                                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Genre header end** (new) | The **Genre header**'s **Then pills** and Sort as one unit, never split and never shrunk: at the right of the first line while it fits, else moved whole to a second line, right-aligned, 12px below. The **Search bar** stays on the first line. `GenreLayout`'s `headerEnd` box in code. |
| **Genre header** (updated) | Since issue 761 it wraps by content: Back, the heading and the **Search bar** on the first line, the **Genre header end** beside them or under them.                                                                                                                                       |

## Genre filter removal

Issue 759, the refactor round 758's decision 8 filed: with nothing writing
a home **Genre filter** since the **Genre pick**, the home stops reading
one.

| Term                           | Definition                                                                                                                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Genre filter** (retired)     | ~~The **Library query**'s restriction to a single **Genre**.~~ Since issue 759 the home narrows to no genre: a `?genre=` held in an old home URL is read past and stays on it, as a held `?quality=` does. A genre is the **Genre page**'s route, reached by a **Genre pick**. |
| **Library query** (updated)    | Since issue 759 the **Search text** + **Minimum rating** + **Sort order**: three parts, where a **Genre query** has its own search and sort.                                                                                                                                   |
| **Other row** (updated)        | Since issue 759 drawn whenever a film lacks a **Genre** and the query leaves one; no filter leaves it out.                                                                                                                                                                     |
| **Other series row** (updated) | Since issue 759 likewise for series.                                                                                                                                                                                                                                           |

## Lead genre only

Design log 81: step 63, initiative `lead-genre-only`, grilled from issue 762.
A household switch, off by default, under which a title belongs to its
**Lead genre** alone; off, a title is in every genre it carries, as before.

| Term                       | Definition                                                                                                                                                                                                                                                                                                                            | Aliases to avoid                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Lead genre only** (new)  | The household's Display preference worded _First genre only_ (`Settings.leadGenreOnly`, stored as `lead-genre-only`, `false` by default), one for Movies and Series: on, a title is in a **Genre** only when it is its **Lead genre**. Read by the server per query, as **TMDB ratings** is; no browse route or client unit knows it. | main genre only, primary genre mode, single genre |
| **Genre membership** (new) | Whether a title is "in" a **Genre**, for the **Genre rows**, the Genre pill's counts, _View all_, the **Genre page** and the **Genre total**: any place in its **Genre order**, or under **Lead genre only** the first. `genreMemberSql` and `genreCountsSql` beside `genreChainSql`. Never the search's genre arm.                   | genre filter, genre match                         |
| **Lead genre** (updated)   | Since log 81 also what a title's **Genre membership** is under **Lead genre only**.                                                                                                                                                                                                                                                   |                                                   |
| **Genre total** (updated)  | Since log 81 counted by **Genre membership**, so under **Lead genre only** it equals the first **Then pill**'s _Any_.                                                                                                                                                                                                                 |                                                   |

## Precise ratings

Design log 82: step 64, initiative `precise-ratings`. Every star strip fills
to the exact **Shown rating** and prints it out of ten; the **Minimum
rating** and _Highest rated_ read it unrounded.

| Term                            | Definition                                                                                                                                                                                     | Aliases to avoid                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Points** (new)                | A rating's place on the shared 0–10 scale, one star two points: a **Rating** in whole points (its half-star units, the same numbers), a **TMDB score** to one decimal. `ShownRating.points`.   | units (for TMDB's), stars out of ten |
| **Score label** (new)           | The number beside a star strip: the **Shown rating** in **Points** to one decimal (`5.4`, a household 3½ ★ `7.0`), after `/ 10` on a **Rating picker**. `toScoreLabel`; none when **Unrated**. | star label, out-of-five value, score |
| **TMDB rating** (updated)       | Since log 82 the **TMDB score** itself, unrounded: a 6.6 draws and prints 6.6. The `tmdbRating` rounding is retired.                                                                           |                                      |
| **Minimum rating** (updated)    | Since log 82 a floor in **Points**, `8.5+` down to `5.0+` in half points (`RATING_CUTOFFS`), on the unrounded **Shown rating**; an old `?rating=` with no row reads as _All ratings_.          |                                      |
| **Half-star segment** (updated) | Since log 82 one whole point: the picker still sets a **Rating** in half stars and prints it as a **Score label** out of ten.                                                                  |                                      |

## Rating bands

Design log 83: step 65, initiative `rating-bands`. The Rating filter asks
for one star at a time, or half a star under a household switch, and every
star is drawn by one SVG icon filled to the share you see.

| Term                         | Definition                                                                                                                                                                                                                                                                                                                                                                                                              | Aliases to avoid                                 |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Rating band** (new)        | What the Rating filter asks for: the **Shown ratings** from a floor up to just below the next band's, in **Points** (`RatingBand { from, below? }`), the top band `5` being `10` alone. The chips `5`, `4+` … `0+` by default (`3+` is 3.0 to 3.9 stars, `?rating=6-8`), or `5`, `4.5` … `0` under **Half-star bands**. **Unrated** titles are in none. `LibraryQuery.ratingBand`, `parseRatingBand`.                   | rating range, bucket, minimum, star filter       |
| **Half-star bands** (new)    | The household's Display preference worded _Half-star rating filter_ (`Settings.halfStarBands`, stored as `half-star-bands`, `false` by default), one for Movies and Series: on, each **Rating band** is half a star wide. Read by the Rating pill (`useHalfStarBands`) and the **Card preferences**, whose cards then print the **Percent label**; the band it picks travels explicit on the URL, so no route knows it. | half-star filter, half-star mode, precise filter |
| **Minimum rating** (retired) | **Retired** by log 83 for the **Rating band**. Was: the **Library query**'s floor on the **Shown rating** (`RATING_CUTOFFS`, `8.5+` to `5.0+`); an old `?rating=7.5` reads as _All ratings_.                                                                                                                                                                                                                            |                                                  |
| **Library query** (updated)  | Since log 83 the **Search text** + **Rating band** + **Sort order**.                                                                                                                                                                                                                                                                                                                                                    |                                                  |
| **Percent label** (new)      | A **Poster card**'s number under **Half-star bands**: the **Shown rating** as a whole percent, `87%` (points × 10, rounded), with the `TMDB` tag after a TMDB one; none when **Unrated**. `toPercentLabel`; `PosterCardMovie.scoreScale` and `StarRating`'s `valueScale` choose it over the **Score label**.                                                                                                            | percentage, score percent, match                 |
| **Score label** (updated)    | Since log 83 a **Poster card** prints it only while **Half-star bands** is off (`8.7`); on, the card prints the **Percent label**. The **Series page** and the **Rating picker** print it in both modes.                                                                                                                                                                                                                |                                                  |

- A rated title is in exactly one **Rating band** of each mode; an **Unrated** one is in none, found under _All ratings_ alone (new, log 83).
- Every drawn star is one `StarIcon` (`src/primitives/Icon/`), its `filled` share the left part of the star you see: a strip's stars by `starFill`, the rating pill's and the Enrichment note's full (new, log 83).

## End-to-end tests

Design log 84: step 66, initiative `end-to-end-tests`. Playwright drives the
built app in the `start` **Shell mode**, through its window, each spec in a
world of its own, TMDB answered on the loopback.

| Term                         | Definition                                                                                                                                                                                                                                                                   | Aliases to avoid                      |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **End-to-end spec** (new)    | A Playwright file in `e2e/specs/`, `<flow>.spec.ts`, driving FamilyFlix through its one window by role, label and text, as the family does. It imports nothing of the app; it knows it through its window, its launch environment and its **Spec sandbox**'s files.          | e2e test (as a term), UI test, script |
| **Spec sandbox** (new)       | One **End-to-end spec**'s own world: a fresh temporary directory holding its `userData` (`FAMILYFLIX_USER_DATA`), database, **Managed media directory**, **Component slot** and a copy of the fixture **Library folders**. Removed when the spec passes, kept when it fails. | test env, temp profile                |
| **Fake TMDB server** (new)   | A loopback HTTP server (`e2e/test-support/fakeTmdbServer/`) answering TMDB's own wire JSON, and art bytes, from a script; an unscripted path answers TMDB's `404`. Not `fakeTmdb`, the server suites' in-process `TmdbClient` double.                                        | mock TMDB, TMDB stub                  |
| **TMDB origin** (new)        | Where the **TMDB client** asks, for the API and the art: TMDB's own hosts, unless `FAMILYFLIX_TMDB_ORIGIN` names a loopback `http:` origin; any other value refuses the start. `tmdbOrigin`, `TmdbClientOptions.origin`.                                                     | TMDB base URL, endpoint override      |
| **Unpackaged run** (updated) | Since log 84 its `userData` is `FAMILYFLIX_USER_DATA` when set (`userDataPath`), else `FamilyFlix (dev)` as before; the **Installed app**'s is never moved.                                                                                                                  |                                       |

- An **End-to-end spec** runs in exactly one **Spec sandbox**, and its app's **Enrichment** asks one **Fake TMDB server** or none (new, log 84).
- A **TMDB origin** can point **Enrichment** only at this machine: it stays the only network client, and no build reaches further than TMDB (new, log 84).

## Library tree

Design log 85: step 67, initiative `library-tree`. The library as it lies on
disk, **Library folder** → **Title folder** → files, one organism on Manage
library, Library folders, Sync and the Export dialog.

| Term                              | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                    | Aliases to avoid                                 |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Library tree** (new)            | The maintainer's view of the library as it lies on disk: each listed **Library folder**, open onto its **Title folders**, a film onto its videos and poster, a series onto its poster and **Season folders**, each onto its episode videos. `features/library-tree/LibraryTree/`, fed by one read, `GET /api/library-tree`.                                                                                                                   | folder view, file browser, explorer              |
| **Tree mode** (new)               | How a **Library tree** is drawn: `manage` (Manage library: the ⋯ menus, the chips, **Select** and the **Bulk bar**), `pick` (Sync and Export: a checkbox on every folder and **Title folder** row, the **Pick** held by the host) or `peek` (Library folders: read-only, a Title folder's press opens its page).                                                                                                                              | tree variant, tree type                          |
| **Tree row** (new)                | One row of a **Library tree** (`TreeRowView`, drawn by `TreeRow`), of four kinds: a root, a **Title folder**, a **Season folder** or a file; and the _Show N more_ and note rows. Replaces the **Title row**.                                                                                                                                                                                                                                 | node, item, line                                 |
| **Added in FamilyFlix** (retired) | Retired by log 94 with the code that read a copied video. It was the **Library tree**'s last root: every title with no listed **Library folder** (a hand add, or one whose folder was removed from the list), the **Managed media directory**'s path under the label. Drawn only when it holds a title.                                                                                                                                       | managed folder (as a root), orphans, unsorted    |
| **Title files** (new)             | What a **Title folder** row opens onto, read from the database when it is opened (`GET /api/library-tree/movies/:id`, `/series/:id`): its held videos and poster by file name, a series' grouped by **Season folder**. Never a directory listing.                                                                                                                                                                                             | folder contents, file listing                    |
| **Tree page** (new)               | What one root draws at a time: its first 25 **Title folders**, then 50 more per _Show N more_. A page of what is drawn, never of what is read.                                                                                                                                                                                                                                                                                                | batch, chunk, server page                        |
| **Tree memory** (new)             | A **Library tree**'s state kept per history entry (`useTreeMemory`), keyed by router and then by `location.key` as `useRestoredScroll` keeps the scroll: the search, kind, genre, chips, what is open, each root's **Tree page**s, **Select** and its **Pick**. Back finds the tree as it was left; a fresh visit starts all collapsed.                                                                                                       | tree store, URL state, session state             |
| **Pick** (new)                    | The titles ticked in a **Library tree**: what a bulk Clear or Delete, a `picked` **Sync** or an **Export** acts on. On the wire a `TitlePick`, `{ movieIds, seriesIds }`. A root's tick picks its titles that match the filters. Its vocabulary is the `titlePick` util (`NO_PICK`, `pickOf`, `pickSize`, `isPicked`, `tickTitle`, `pickedTitles`, `parseTitlePick`); the server reads a Pick body through `pickBody`, over `parseTitlePick`. | selection, checked titles, `Pick` (TypeScript's) |
| **Select** (new)                  | Manage library's toolbar toggle (_Select_ / _Done_) that puts a checkbox on every root and **Title folder** row; _Done_ drops the **Pick**.                                                                                                                                                                                                                                                                                                   | edit mode, multi-select                          |
| **Bulk bar** (new)                | The sticky bar under a `manage` tree with a **Pick**: _37 titles picked_, _31 movies · 6 series_, _Clear selection_, _Sync with TMDB_, _Clear details_, _Delete…_.                                                                                                                                                                                                                                                                            | action bar, toolbar                              |
| **Checkbox** (new)                | The tri-state atom (`src/primitives/Checkbox/`): a `<button role="checkbox">`, `checked` `true`, `false` or `'mixed'` (a root partly ticked).                                                                                                                                                                                                                                                                                                 | tick box, check                                  |
| **Enrichment scope** (updated)    | Since log 85 also `picked` (_Pick titles_): the titles of a **Pick**, which `StartEnrichment` names as `movieIds` and `seriesIds`.                                                                                                                                                                                                                                                                                                            |                                                  |
| **Export** (updated)              | Since log 85 the whole library or a **Pick** (_What to export_: _The whole library_ / _Choose titles…_), `StartExport.pick`.                                                                                                                                                                                                                                                                                                                  |                                                  |
| **Library title** (updated)       | Since log 85 the wire shape of one **Title folder** row, read by `GET /api/library-tree`, with its root (`libraryFolderId`), its **Title folder**'s name (`folderName`), its genres and its rating parts. `GET /api/library-titles` is retired.                                                                                                                                                                                               |                                                  |
| **Title row** (retired)           | ~~One title on the **Manage library page**.~~ Since log 85 a **Title folder** **Tree row**; its _Edit ▾_ and ⋯ are one ⋯.                                                                                                                                                                                                                                                                                                                     |                                                  |
| **Manage library page** (updated) | Since log 85 its header over a `manage` **Library tree**; the _Movies N_ / _Series N_ tabs are retired for the tree's _All_ / _Movies_ / _Series_ pill.                                                                                                                                                                                                                                                                                       |                                                  |

- A **Title folder** row sits under exactly one root: its listed **Library folder**; a title in no listed folder has no row, and is deleted from its detail page (log 94).
- A **Pick** names titles, never folders: a root's tick adds the root's matching titles, and a later filter does not change what was picked (new, log 85).
- A **Library tree** has one **Tree mode**, and one **Tree memory** per history entry (new, log 85).

## Episode skip

Design log 86: step 68, initiative `episode-skip`. Changing episode without
leaving the player.

| Term                           | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                             | Aliases to avoid                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| **Episode skip** (new)         | The player's _Previous episode_ and _Next episode_ buttons, after _Forward 10s_ in the transport row, and their keys `p` and `n` (`useEpisodeSkip`): each a **Sideways move** to a **Neighbour episode**. Drawn for every **Episode**, disabled where there is no neighbour, absent for a **Movie** by itself. In a **Playlist** it walks the **Playlist queue** instead, and is drawn for a **Movie** too (log 89). Marks nothing **Watched** itself. | skip (alone), track skip, previous/next track        |
| **Neighbour episodes** (new)   | The **Episode** before and the one after the one playing, in series order: season, then number, across seasons, watched or not, Season 0 first. `previous` and `next` on the player's episode read, each an `EpisodeRef` or `null`.                                                                                                                                                                                                                    | adjacent episodes, siblings, next episode (for this) |
| **Up next card** (updated)     | Since log 86 it names the **Neighbour** after this title, not the **Next episode** _Resume_ plays: a **Neighbour episode**, or in a **Playlist** the next entry of its queue, a **Movie** included (log 89); its _Cancel_ stops the auto-play and leaves **Episode skip** working.                                                                                                                                                                     |                                                      |
| **Finish threshold** (updated) | Since log 86, on the way out past 95% a title is **Watched** if it was watched at all in this sitting: a **Watch tick** already written, or 5 seconds moved since it started playing. How long ago the last tick was doesn't matter. Opened there and left at once, nothing is written.                                                                                                                                                                |                                                      |
| **Sideways move** (updated)    | Since log 86 **Episode skip** is its third caller. In the player every one goes through `moveToEpisode`.                                                                                                                                                                                                                                                                                                                                               |                                                      |

## Continue edit

Design log 87: step 69, initiative `continue-edit`. Taking titles out of the
Continue Watching row without finishing them.

| Term                                | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                       | Aliases to avoid             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| **Continue edit** (new)             | The **Continue Watching row**'s edit mode, both tabs: the **Row edit button** turns every **Continue card**'s play badge into _Remove_ and the card inert, until _Done_. One boolean in `ContinueRow`, never stored; changing tab or **Row view**, or leaving Browse, ends it.                                                                                                                                                                   | manage mode, select mode     |
| **Row edit button** (new)           | The 36px pill right after a row's heading: a pencil and _Edit_, or _Done_ alone on `accent`. `RowEditButton` in code. The Continue Watching row has one, and since log 89 the _Playlists_ tab's heading, whose edit mode puts a _Delete_ on each **Playlist card**.                                                                                                                                                                              | edit icon, pencil button     |
| **Removed from Continue** (new)     | A **Movie** or **Series** with `continue_removed_at` set and no later **Last watched at** (for a Series, the latest of its **Episodes**'). Only the **Continue Watching row** leaves it out: it stays **In-progress** and keeps its **Resume position**, and watching it again brings it back: a **Watch tick** or, for a **Series**, an **Episode** marked watched as well. Written by a **Single-signal write**; not in the **Library sheet**. | taken out, hidden, dismissed |
| **Continue Watching row** (updated) | Since log 87, the **In-progress** titles not **Removed from Continue**: `continueOnly` on the movie query, once `inProgressOnly`.                                                                                                                                                                                                                                                                                                                |                              |
| **Continue card** (updated)         | Since log 87, a `div` with the button role, as the **Poster card** is, because in **Continue edit** it holds a button of its own.                                                                                                                                                                                                                                                                                                                |                              |

## Watched edit

Design log 88: step 70, initiative `watched-edit`. Marks that read at a glance,
cover more than one episode, and can be taken back.

| Term                      | Definition                                                                                                                                                                                                                                                                                           | Aliases to avoid                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Watch state** (new)     | What playing or marking leaves on a **Movie** or **Episode**, as one value: **Watched**, **Resume position** and **Last watched at**. What Undo puts back. `WatchState` in code, its rules in `utils/watchState/` for both build targets; **Status** is derived from its first two (`deriveStatus`). | watch trio, progress, snapshot     |
| **Watch mark** (new)      | What a press asks of one or more **Episodes** of one **Series**: `watched`, `unwatched` or `reset`. Only an episode whose **Status** or **Resume position** it would alter is changed (`altersWatchState`), to what `withWatchMark` says; `watched` never touches one already **Watched**.           | flag, toggle, bulk action          |
| **Watched button** (new)  | The round 36px **Control** on an **Episode row**, drawing its **Status**: an empty ring, a ring filled to the **Resume position**, or a filled disc with a check. One press flips **Watched**. `WatchedButton` in code.                                                                              | checkbox, tick box, watched box    |
| **Episode menu** (new)    | The ⋯ **Menu** on an **Episode row**: _Mark as watched_ or _Mark as unwatched_, _Mark everything up to here as watched_, and, while **In-progress**, _Start over_.                                                                                                                                   | row menu, context menu             |
| **Watched menu** (new)    | The **Menu** that marks or resets a whole **Season** or **Series**: opened by the **Watched ▾** pill on the **Season page** and by the check circle on the **Series page**.                                                                                                                          | mark menu, bulk menu               |
| **Watched reset** (new)   | The `reset` **Watch mark** over a **Season** or **Series**: every episode unwatched with no **Resume position**. _Reset season_ and _Reset all seasons_ on screen; **Last watched at** stays.                                                                                                        | reset (alone), clear, unwatch all  |
| **Start over** (new)      | The `reset` **Watch mark** on one **In-progress** episode. It plays nothing.                                                                                                                                                                                                                         | restart, replay                    |
| **Up to here** (new)      | The regular **Episodes** of a **Series** up to and including one, across **Seasons**, Season 0 left out; from a special, the specials up to it. `episodesUpTo` in code.                                                                                                                              | previous episodes, watched through |
| **Undo notice** (new)     | An **Actionable snackbar** offering _Undo_ that its own screen takes off, after 7s or on leaving. `useUndoNotice` in code; for a **Watch mark**, a movie's check and an edit of a **Playlist** through `useMarkUndo`, which keeps to the latest one, and for a removal in **Continue edit**.         | undo toast, timed snackbar         |
| **Episode row** (updated) | Since log 88 it ends in the **Watched button** and the **Episode menu**, in place of the watched box.                                                                                                                                                                                                |                                    |
| **Season page** (updated) | Since log 88 the count line ends in **Watched ▾**, in place of _Mark season watched_, and _Other seasons_ are **Season cards**, not pills.                                                                                                                                                           |                                    |
| **Series page** (updated) | Since log 88 its check circle opens the **Watched menu**; the accent wash still says every episode is watched.                                                                                                                                                                                       |                                    |

## Playlists

Design log 89: step 71, initiative `playlists`. An evening's titles lined up,
and the place kept.

| Term                                | Definition                                                                                                                                                                                                                                                                                                                       | Aliases to avoid                       |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **Playlist** (new)                  | A named, ordered list of **Playlist items**, the household's, with a **Loop** switch and a **Playlist cursor**. Its name is unique whatever the case. Not in the **Library sheet** or an **Export**, and erased by a **Factory reset**.                                                                                          | list, collection, watchlist, mix       |
| **Playlist item** (new)             | One **Movie**, whole **Series** or single **Season** in a **Playlist**, there at most once; a series and one of its seasons may both be. Named by its item key (`playlistItemKey`: `movie:<id>`, `series:<id>`, `season:<id>:<n>`), and gone when its title is deleted.                                                          | entry, track                           |
| **Playlist queue** (new)            | What a **Playlist** plays, film by film and episode by episode: a movie is one entry, a season its episodes in order, a series its regular seasons and then its specials. Worked out by the server on every read (`playlistQueue`), never stored, so a new episode joins by itself.                                              | play order, resume queue, up next list |
| **Playlist cursor** (new)           | Which entry of the **Playlist queue** a **Playlist** is on: an item key and, for a series or a season, an **Episode**. It holds no seconds: those are the title's **Resume position**. A playlist is started while its cursor is in the queue, which `queueIndexOf` (`src/utils/`) answers for the server and the browser alike. | playlist position, bookmark, progress  |
| **Loop** (new)                      | A **Playlist**'s switch to start again from its first entry after its last. The whole playlist only.                                                                                                                                                                                                                             | repeat, replay                         |
| **Playlist card** (new)             | The poster-sized card on the _Playlists_ tab: a **Poster collage**, the **Playlist tag**, the name and _3 titles · 5h 10m_. In the tab's edit mode it holds a _Delete_. `PlaylistCard` in code.                                                                                                                                  | playlist tile, playlist poster         |
| **Poster collage** (new)            | The posters of a **Playlist**'s first four titles in one frame, on the **Playlist card** and on its **Continue card**; a title with no poster draws its **Gradient fallback**. `PosterCollage` in code.                                                                                                                          | mosaic, thumbnail grid                 |
| **Playlist tag** (new)              | The _PLAYLIST_ pill at the top left of both cards, a loop mark after it on the **Playlist card** while **Loop** is on. `PlaylistTag` in code.                                                                                                                                                                                    | badge, label                           |
| **Playlist page** (new)             | `/playlist/:id`: a **Playlist**'s name, _Play_ or _Resume · 3 of 9_, **Loop**, _Add titles_ and its items in order. A row opens its title's page.                                                                                                                                                                                | playlist detail, playlist view         |
| **Playlist button** (new)           | The control that puts a title in playlists: a round one on the **Movie detail page** and the **Series page**, a _Playlists ▾_ pill on the **Season page**. Its **Menu** ticks each **Playlist** the title is in. `PlaylistButton`, placed by `AddToPlaylist`.                                                                    | add button, save button                |
| **Add titles dialog** (new)         | The picker over the **Playlist page**: _Movies_ and _Series_, whose toggles act at once, and _Folders_, the **Library tree** whose **Pick** is added in one press. `PlaylistAddModal` in code.                                                                                                                                   | title picker, import                   |
| **Neighbour** (new)                 | What plays before or after the title playing: the **Playlist queue**'s entry in a playlist, a **Neighbour episode** otherwise. **Episode skip** and the **Up next card** read the one pair, which `Player` picks once, so in a playlist a **Movie** has them too. `Neighbour` in code, the player's `neighbour` unit.            | sibling, adjacent title                |
| **Title tab** (new)                 | A **Library tab** that is a kind of title: `TitleTab = 'movies' \| 'series'`. What a **Genre page**, a **Row view** and a genre list are chosen by.                                                                                                                                                                              | kind tab, media type                   |
| **Library tab** (updated)           | Since log 89 one of three: `playlists` joins `movies` and `series`. Also a **Start tab**. On `playlists` the header's search narrows the **Playlist cards** by name, in the browser.                                                                                                                                             |                                        |
| **Tree mode** (updated)             | Since log 89 a fourth, `playlist` (the **Add titles dialog**): `pick`, but titles already in the **Playlist** read _In playlist_ and can't be ticked, and no **Title folder** opens.                                                                                                                                             |                                        |
| **Continue card** (updated)         | Since log 89 also a started **Playlist**'s, first in the row on both tabs: its **Poster collage**, the **Playlist tag** and _3 of 9 · Resume S01E04_. A press plays it.                                                                                                                                                          |                                        |
| **Removed from Continue** (updated) | Since log 89 a **Playlist** can be, until it is next played: its `continue_removed_at` against its `last_played_at`.                                                                                                                                                                                                             |                                        |
| **Undo notice** (updated)           | Since log 89 its timing is `useActionNotice`'s, which also serves the _Open_ notice after _New playlist…_ on a title's page.                                                                                                                                                                                                     |                                        |

## Drive handover

Design log 90: step 72, initiative `drive-handover`. One drive, two PCs, no
internet on the second.

| Term                               | Definition                                                                                                                                                                                                                                                                                   | Aliases to avoid                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Drive handover** (new)           | A drive of **Library folders** Synced on one PC and opened on another that has no internet, everything coming from its **Title folders** and **Library sheets**.                                                                                                                             | migration, transfer, sync (that is TMDB's)   |
| **Foreign sheet** (new)            | A **Library sheet** on disk that this library neither wrote nor read last, by its `sheet_hash`: the other PC's, or one edited by hand. The writer leaves it alone until a run reads it. Told by `isForeignSheet` (`import-backup/sheetHashOf/`), which the writer and the importer both ask. | newer sheet, conflicting sheet, unread sheet |
| **Relocate** (new)                 | Re-pointing a listed **Library folder**'s path with its id kept, so its **Linked videos** play again. Done by FamilyFlix for a changed drive letter (`createRelocate`'s `lookForMoved`), or by adding the folder again (`admitFolder`).                                                      | re-link, remap, move (no file moves)         |
| **Moved folder** (new)             | A path that holds more than half of a sample of an **Unreachable** folder's **Linked videos**, under the same relative paths. What a **Relocate** needs, asked by `isMovedFolder` (`media/`).                                                                                                | new location, same folder                    |
| **Unreachable** (updated)          | Since log 90 a folder is looked for under the other drive letters before it is said to be so.                                                                                                                                                                                                |                                              |
| **Spec sandbox** (updated)         | Since log 90 it can hold a second PC (`anotherPc`): a `userData`, database, media and slot of its own, sharing only the bundled FFmpeg.                                                                                                                                                      |                                              |
| **Bulk import** (updated)          | Since log 90, a scanned **Library folder** that holds a **Foreign sheet** is read by it before the upload, as a **New folder** with a sheet of its own is. A film no row names is a **Problem** only when the library doesn't hold it and its folder's own sheet didn't settle it.           |                                              |
| **Library sheet writer** (updated) | Since log 90, records the hash of each sheet it writes, or finds already right, and never writes over a **Foreign sheet**.                                                                                                                                                                   |                                              |
| **Already in library** (updated)   | Since log 90, asked too of a film no row names, and of one _Import as_ or the **Folder picker** is pressed on, at the press: it is linked to where it was found, **Found again** when its video is missing, and never added twice.                                                           |                                              |
| **Folder picker** (updated)        | Since issue 879 a press on a film held by then links it to the picked folder, and the film takes its row's **Sheet fills**.                                                                                                                                                                  |                                              |
| **Review outcome** (updated)       | Since issue 879 `redrawn` is also the row turned into the `differs` of a held film a **Folder picker** press found, in its place.                                                                                                                                                            |                                              |

## Player list

Design log 91: step 73, initiative `player-list`. Any title of the show or the
playlist, chosen without leaving the player.

| Term                        | Definition                                                                                                                                                                                                                                                                                                                            | Aliases to avoid                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **Player list** (new)       | The player's _Episodes_ button, _Playlist_ in a **Playlist**, directly left of _Fullscreen_ in the transport row, and the `Menu` it opens upward (`PlayerListMenu`): every **Episode** of the show under a heading per season, or the **Playlist queue**. Drawn when **Episode skip** is, disabled until it lands and with one title. | queue, episode picker, up next list |
| **Title line** (new)        | What the player's top bar says is playing, `Heat` or `Harbor & Vine · S02E04 · The Auction` (`titleLine`). A **Player list** row says the same, without the show's name in a show.                                                                                                                                                    | header, caption, now playing        |
| **Menu heading** (new)      | A group's name over its rows in a `Menu`, _Season 2_, which the arrow keys walk past (`MenuHeading`).                                                                                                                                                                                                                                 | menu label, section title           |
| **Up next card** (updated)  | Since issue 887 an open menu of the player's is drawn over it: a menu opened by hand goes over what appears by itself. Its seconds still run under one.                                                                                                                                                                               |                                     |
| **Sideways move** (updated) | Since log 91 choosing a **Player list** row is one too, the same move **Episode skip** makes there.                                                                                                                                                                                                                                   |                                     |

## Moving backdrop

Design log 92: step 74, initiative `moving-backdrop`. A title's page plays a few
seconds of its own video behind it, cut ahead and kept in managed storage.

| Term                           | Definition                                                                                                                                                                                                                                                                                                                                          | Aliases to avoid                    |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **Moving backdrop** (new)      | The household's Setting, off by default (`movingBackdrop`), under which a **Movie detail page** or a Series page plays its title's **Backdrop clip** over its still **Detail backdrop**, from 1.5 s after it opens; never under reduced motion, nor on a **Season page** or a **Playlist page**.                                                    | video background, autoplay, trailer |
| **Backdrop clip** (new)        | A title's 10 silent seconds from the **Frame point** of its **Clip source**, the last fading into the first so it loops: `backdrop.clip.mp4` in its **Media folder**, recorded in `backdrop_clips` with the video it was cut from. Never exported, nor written into a **Library folder**.                                                           | trailer, preview, teaser, loop      |
| **Clip source** (new)          | The one video a title's **Backdrop clip** is cut from: a movie's own, or a series' first **Episode**, a special only when it has no other. A clip of any other video is out of date, and never drawn.                                                                                                                                               | sample, input                       |
| **Clip sweep** (new)           | The server's background pass while **Moving backdrop** is on: each title with no **Backdrop clip** of its **Clip source**, movies first, cut one at a time below normal priority. Started by the server's start, the switch and a **Library change**; stopped around a **Component swap** and a **Factory reset**, and by the **Ordered shutdown**. | clip job, generator, backfill       |
| **Clip budget** (new)          | How long one cut may take: 60 s; when it runs out the process is killed and the title has no clip until it is asked again: at the next start, after a stop of the **Clip sweep**, or once its **Clip source** is another video.                                                                                                                     | timeout (in prose)                  |
| **Detail backdrop** (updated)  | Since log 92 the movie and series pages may draw a **Backdrop clip** in it, between the art and the **Backdrop veil**: its only motion.                                                                                                                                                                                                             |                                     |
| **Late reserve** (updated)     | Since log 92 it lives in `media/` (`media/lateReserve/`), and the **Clip sweep** reserves through it too, as the **Frame fill** does: a **Backdrop clip** in hand makes a title's **Media folder** as an image does.                                                                                                                                |                                     |
| **Ordered shutdown** (updated) | Since log 92, stops the **Clip sweep** once the listener has closed, so no request can start it again, and no run starts once the shutdown has begun.                                                                                                                                                                                               |                                     |
| **Factory reset** (updated)    | Since log 92, also takes the **Backdrop clips** and their rows. It stops the **Clip sweep** before the erase, and asks for a running import or **Sync** again after its waits, so one begun meanwhile refuses it.                                                                                                                                   |                                     |
| **Component swap** (updated)   | Since log 92, made with the **Clip sweep** stopped, the sweep started again whatever came of it, so a cut never causes the **In-use refusal**. Taking the **Uploaded component** out is done the same way.                                                                                                                                          |                                     |

## Motion

Design log 93: step 75, initiative `motion`. One scale for everything that moves:
cards that grow and never lift, things that leave as well as arrive, and a
Backdrop clip that plays twice and settles.

| Term                          | Definition                                                                                                                                                                                                                                                                                                                                                                                                                                                | Aliases to avoid                           |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **Exit** (new)                | The `durFast` for which a closed dialog, menu or snackbar is still drawn, going back the way it came on `easeIn`. It is already closed: `inert`, hidden from assistive technology, its focus handed back. Held by `useExit`, with the content it had, for `EXIT_MS`, which is `durFast` for all three; a screen has none.                                                                                                                                 | closing state, unmount animation, fade-out |
| **Screen fade** (new)         | The opacity-only arrival of a screen, `durScreen`, drawn by the **Content frame** as the screen mounts; never the player's, never between two **Seasons** or two **Genre pages**, and never the home the welcome opens, which the **Home layer** fades in.                                                                                                                                                                                                | page transition, route animation, slide    |
| **Row card** (new)            | A **Card** as wide as its page, the **Episode row** and the **Playlist item row**: its **Hover** deepens the shadow and draws the accent line, and it never moves. Composes `rowCard`, which carries its **Keyboard focus** outline too.                                                                                                                                                                                                                  | list card, lifted row                      |
| **Clip reveal** (new)         | The **Backdrop clip** fading in over its still for `durReveal`, once it is playing.                                                                                                                                                                                                                                                                                                                                                                       | pop-in, crossfade                          |
| **Settled clip** (new)        | A **Backdrop clip** that has ended twice in one visit, faded out over 1.6 s and played no more until the page is opened again.                                                                                                                                                                                                                                                                                                                            | stopped clip, finished video               |
| **Card** (updated)            | Since log 93, its **Hover** grows the frame to `1.035` under a sheen, a deeper shadow and an accent ring while the art zooms to `1.07`, answered on the card's root and by **Keyboard focus** too; its **Press** sinks to `.985`. No Card lifts. In an edit mode it stands still. Composes `cardRoot`, `cardFrame` and `cardArt`, with `cardStill` in place of the last two in an edit mode. A **Season card** has no zoom, and a **Row card** no travel. |                                            |
| **Hover** (updated)           | Since log 93, `durHover` on a **Card**, still `durFast` on a **Control**; a Card's scale needs a pointer that can hover.                                                                                                                                                                                                                                                                                                                                  |                                            |
| **Press** (updated)           | Since log 93, `durInstant` (80ms) on a **Card**, a token; a **Control** keeps its 60ms, written once in `controlStates`.                                                                                                                                                                                                                                                                                                                                  |                                            |
| **Motion tokens** (updated)   | Since log 93, `durInstant` 80ms, `durFast` 140ms, `durBase` 200ms, `durHover` 260ms, `durSlow` 320ms, `durScreen` 240ms and `durReveal` 900ms, with `easeOut` to arrive, `easeIn` to leave and `easeInOut` to do both; the **Welcome splash** keeps its own three curves.                                                                                                                                                                                 |                                            |
| **Reduced motion** (updated)  | Since log 93, also takes every delay, a **Card**'s scale and zoom, and the **Exit**.                                                                                                                                                                                                                                                                                                                                                                      |                                            |
| **Moving backdrop** (updated) | Since log 93, plays its clip twice per visit, then the **Settled clip** leaves the still; it pauses while the window is hidden or less than 15% of the page's first screenful is in view, and a pause is no play.                                                                                                                                                                                                                                         |                                            |
| **Backdrop clip** (updated)   | Since log 93, its fade joins the first play to the second; the page no longer loops it. The file is unchanged.                                                                                                                                                                                                                                                                                                                                            |                                            |

## Library sync

Design log 94: step 76, initiative `library-sync`. One way in: put a title in a
linked folder and sync. The code speaks these words too; an older section that
says a scan or an export describes what went.

| Term                              | Definition                                                                                                                                                                                                                                                                                                                                                                                                   | Aliases to avoid                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| **Library sync** (new)            | One press of _Sync library_, or an add of a **Library folder**: every reachable folder checked for new, changed and missing titles, then details fetched for the titles that run added. **Sync** alone now means this, never TMDB.                                                                                                                                                                           | scan, rescan, refresh, import                  |
| **Import from spreadsheet** (new) | A **Library sync**'s run over a **Sheet** in place of the folders alone, set up at `/import` and drawn at `/sync`: its rows read, then the titles they name added from the **Library folders**. It fetches no details, and becomes the **Last sync**.                                                                                                                                                        | bulk import, sheet run                         |
| **Current sync** (new)            | The one run the server holds, a **Library sync** or a spreadsheet import, `CurrentSync` at `/api/sync/current`. It belongs to the app, not to a screen: the `SyncProvider` reads it above the routes.                                                                                                                                                                                                        | job, sync session, current run                 |
| **Last sync** (new)               | The last run that finished, with its unsettled **Problems**, kept in the library's `last_sync` row so its review outlives the app. A cancelled run never becomes it.                                                                                                                                                                                                                                         | history, previous run                          |
| **Attention count** (new)         | How many **Problems** of the **Last sync** are unsettled, drawn on the Sync card as a button that opens the review.                                                                                                                                                                                                                                                                                          | badge, error count                             |
| **Checked video** (new)           | A found video the run has settled: held, imported, left out, or filed as a **Problem**. What the first stage counts.                                                                                                                                                                                                                                                                                         | scanned file, processed file                   |
| **Loose video** (new)             | A video at the top of a **Library folder**, in no **Title folder**: a hard `loose` **Problem**, _Skip_ its one press. FamilyFlix never offers to move it.                                                                                                                                                                                                                                                    | stray file, orphan video                       |
| **Fetch details** (new)           | The one name for asking TMDB about one title or a **Pick**, on every surface. The **Enrichment** domain does it.                                                                                                                                                                                                                                                                                             | sync with TMDB, sync metadata, fetch from TMDB |
| **Quiet note** (new)              | The one faint line under a run's result that says what was skipped: details, or an **Unreachable** folder. Never a dialog, never red.                                                                                                                                                                                                                                                                        | warning, alert, banner                         |
| **Quiet note** (updated)          | Drawn by `QuietNote` on the done face and the review, with _Add a key_ when a TMDB key is what it lacked.                                                                                                                                                                                                                                                                                                    |                                                |
| **Form memory** (new)             | The **Movie form**'s unsaved values and picked files, kept per history entry (`useFormMemory`), so a trip to Settings and Back loses nothing. A save, a cancel, _Skip this one_ or Back out of the form forgets it; past ten forms left unfinished, the longest untouched goes. In memory only.                                                                                                              | draft store, autosave                          |
| **Video refusal** (new)           | The notice under a video slot when a pick lies in no **Library folder**: the pick is not taken and the slot stays as it was, until the next pick or a Remove. Also under _＋ Add episode files_, where the videos inside one are still taken. `components/VideoRefusal/`.                                                                                                                                    | upload error, copy warning                     |
| **Empty home** (new)              | What the **Browse home** draws in place of its shelves while the library holds no title at all, on every tab.                                                                                                                                                                                                                                                                                                | empty state, onboarding, welcome               |
| **Page column** (new)             | The one centred column every screen's content sits in, `PageColumn`, at the **Page measure**. The lint rule `familyflix/page-layout` fails on a screen that sets its own.                                                                                                                                                                                                                                    | container, wrapper, content width              |
| **Backup** (new)                  | What an **Export** is called since log 94, on screen and in code: _Back up library_ writes a **Backup folder**. The formats and every name on disk stay.                                                                                                                                                                                                                                                     | export, dump                                   |
| **Backup folder** (new)           | An **Export folder**'s name since log 94. One written before it reads the same.                                                                                                                                                                                                                                                                                                                              | export folder, bundle                          |
| **Library folder** (updated)      | Since log 94, _Linked folder_ on screen; `library_folders` and the term stay. Added and removed on Settings, refused while a run is live, and an add starts a **Library sync**.                                                                                                                                                                                                                              |                                                |
| **New folder** (updated)          | Since log 94, a **Library folder** no run has read to its end, and _Not synced yet_ is its one wording: on its **Folder row** and in the **Library tree**, with _N titles · not synced yet_ on the row when it holds some.                                                                                                                                                                                   | not scanned yet                                |
| **Reset dialog** (updated)        | Since log 94, the Library sheet's line reads _Each library folder’s \_meta sheet: syncing the folder again brings its titles back as they were (delete \_meta first to start clean)_, and the backups are named _backups_, not exports.                                                                                                                                                                      |                                                |
| **Linked video** (updated)        | Since log 94, the only kind of video. No route takes a video's bytes, and an edit's replacement is linked by its path.                                                                                                                                                                                                                                                                                       |                                                |
| **Problem** (updated)             | Since log 94, also `loose` (hard), and `several` and `none` (soft), a TMDB match a **Library sync** could not settle, told from the folders' kinds by `isMatchKind`. A **Title folder** that cannot be read is `failed`. Settled ones leave the **Last sync** too.                                                                                                                                           |                                                |
| **Take out** (updated)            | Since log 94, asks the disk again for a film as it did for a show: a film whose video is back only drops its row. It never deletes a copied video: the row, the art and the tracks go, the file stays where it lies in the **Managed media directory**.                                                                                                                                                      |                                                |
| **Enrichment scope** (updated)    | Since log 94, `single` and `picked` alone. A **Library sync** names its titles itself, fills gaps and raises no **Field conflict**.                                                                                                                                                                                                                                                                          |                                                |
| **Page measure** (updated)        | Since log 94, 960px, and the Movie, Series, Season and Playlist pages' too.                                                                                                                                                                                                                                                                                                                                  |                                                |
| **Movie form** (updated)          | Since log 94, at `/edit`, with four jobs: the two edits and the two **Resolves**. It adds nothing.                                                                                                                                                                                                                                                                                                           |                                                |
| **Folder scan** (retired)         | By log 94, for the **Library sync**, with the **Scan scope** and the **Library folders page**.                                                                                                                                                                                                                                                                                                               |                                                |
| **Tree mode** (updated)           | Since log 94 `peek` is retired with the **Library folders page**, its one host: `manage`, `pick` and `playlist` stay.                                                                                                                                                                                                                                                                                        |                                                |
| **Picked file** (updated)         | Since log 94, never a video: only art and a subtitle travel as bytes. A picked video is a **Found file**, or is refused.                                                                                                                                                                                                                                                                                     |                                                |
| **Import mode** (retired)         | By log 94, for an import and for the **Movie form** alike: everything is linked. The _Added in FamilyFlix_ root went with the code that read a copied video, which now reads as a **Missing video**.                                                                                                                                                                                                         |                                                |
| **Kind tabs** (retired)           | By log 94, with the form's adds: a job names its kind, a **Series Resolve** by its **Problem**'s.                                                                                                                                                                                                                                                                                                            |                                                |
| **Show folder pick** (retired)    | By log 94, with the series add, its **Show folder read** and `GET /api/show-folder`: a show is put in a **Library folder** and synced.                                                                                                                                                                                                                                                                       |                                                |
| **Film folder read** (retired)    | By log 94, with the movie add, its **Folder art** and `GET /api/film-folder`.                                                                                                                                                                                                                                                                                                                                |                                                |
| **Add and sync** (retired)        | By log 94, with the form's _Check TMDB_ card: a **Library sync** fetches the details of what it adds.                                                                                                                                                                                                                                                                                                        |                                                |
| **Form job** (new)                | Which of its four jobs the **Movie form** does, read off `/edit` by `formJob`: `?movie=`, `?series=`, or either kind's `?problem=`. It answers `null` when the address names none, and the form steps to `/settings`.                                                                                                                                                                                        | form context, form mode                        |
| **Form context** (updated)        | Since log 94, no **add**: **edit** and **import** alone, the **Form job** naming them.                                                                                                                                                                                                                                                                                                                       |                                                |
| **Fresh home** (updated)          | Since log 94, the form's _Add to library_ is none of them, for either kind.                                                                                                                                                                                                                                                                                                                                  |                                                |
| **Landing** (updated)             | Since log 94, also where a form whose record is gone goes by itself: the title's page after an edit, `/sync` after a **Resolve**. With nothing behind it, the landing takes the form's own place, so its Back never returns to it.                                                                                                                                                                           |                                                |
| **Path bridge** (updated)         | Since log 94, reads every video picked on the **Movie form**: under a **Library folder** it is taken by its path, elsewhere it draws the **Video refusal**. A browser has none, so there a video slot draws no picker and no ✕.                                                                                                                                                                              |                                                |
| **Found file** (updated)          | Since log 94, a **Resolve**'s own, or a video picked inside a **Library folder** on any job. It is refused under no **Library folder**, under another kind's name than its slot holds, and, for a video, when it is not there any more.                                                                                                                                                                      |                                                |
| **Bulk import** (retired)         | By log 94, for the **Import from spreadsheet**: its running and review screens, its stepper and every `/api/import` route are gone, and `/import` is the setup alone.                                                                                                                                                                                                                                        |                                                |
| **Current run** (updated)         | Since log 94, the importer's own, in memory only while a **Library sync** or an **Import from spreadsheet** walks and adds. It has no review: a run that ends is let go at once, its **Problems** handed to its watcher, and all that stays is a **Library sheet** a `differs` still holds. `running()` says whether there is one. No route answers it and no screen reads it: that is the **Current sync**. |                                                |
| **Import phase** (retired)        | By log 94 and its refactor: no stepper draws one and the importer keeps none. How far a run has got is the **Current sync**'s to say.                                                                                                                                                                                                                                                                        |                                                |
| **Review step** (updated)         | Since log 94, a run's **Problems** are reviewed at `/sync`, off the **Last sync**, where every **Resolve** lands and leaves from. An **Enrichment run** keeps its own.                                                                                                                                                                                                                                       |                                                |
| **Dismiss** (updated)             | Since log 94, `POST /api/sync/problems/dismiss`, one id or many.                                                                                                                                                                                                                                                                                                                                             |                                                |
| **Activity log** (updated)        | Since log 94, the **Current enrichment run**'s alone: an import keeps none, so what it passes over without a **Problem** is told nowhere.                                                                                                                                                                                                                                                                    | import log                                     |
| **Log line** (updated)            | Since log 94, a **Fetch details**' line only. Every older entry that says a scan or an import logs a line, a **Warning line** among them, describes what went.                                                                                                                                                                                                                                               |                                                |
| **Layout warning** (retired)      | By log 94, with the importer's **Activity log**. An **Off-layout folder** and a **Loose video** are **Problems**; a **Doubled place** and an **Orphaned row** are read the same and told nowhere.                                                                                                                                                                                                            |                                                |
| **Sheet reader** (updated)        | Since log 94, still reports each `SheetSkip` through `onSkip`; no run logs one.                                                                                                                                                                                                                                                                                                                              |                                                |
| **Placed video** (updated)        | Since log 94, always a **Linked video**, or `null` when it lies under no listed **Library folder**.                                                                                                                                                                                                                                                                                                          |                                                |
| **Just what was added** (retired) | By log 94, with the import's hand-off to an **Enrichment run**: a **Library sync** fetches the details of what it added itself.                                                                                                                                                                                                                                                                              |                                                |
| **Sync** (updated)                | Since log 94, the **Library sync** and nothing else, in the code too. TMDB's work is a **Fetch details**, its domain still **Enrichment**; every older entry that says a Sync writes, stores or asks TMDB means a **Fetch details**, or a **Library sync**'s own pass over what it added.                                                                                                                    |                                                |
| **Fetch details** (updated)       | Of one title (once the **Single-title Sync**) or of a **Pick**. It runs beside a **Library sync** and changes neither its run nor its **Last sync**. Its busy sentence is _Details are already being fetched._                                                                                                                                                                                               |                                                |
| **Details state** (updated)       | Since log 94, `matched` (a `tmdb_id`), `own` or `none`; `matched` was `synced`, and its dot reads _Details from TMDB_. Worked out, never stored.                                                                                                                                                                                                                                                             |                                                |
| **Waiting run** (updated)         | Since log 94, another title's or a **Pick**'s. The **Let-go line** reads _Starting lets go of the picked titles' details waiting for review._, or _another movie's_ or _another series' details_.                                                                                                                                                                                                            |                                                |
| **Bulk bar** (updated)            | Since log 94, its _Fetch details_ was _Sync with TMDB_, as in a title's menu.                                                                                                                                                                                                                                                                                                                                |                                                |
| **Network group** (updated)       | Since log 94, the **TMDB key** and its test alone. The _Sync metadata & posters_ row went, with its counts and its last-synced date, so the **Codecs row** is the one **Navigation row**.                                                                                                                                                                                                                    |                                                |
| **Full details** (updated)        | Since log 94, counted nowhere: only half of what makes a **Sync gap**, which a **Library sync** reads.                                                                                                                                                                                                                                                                                                       |                                                |
| **Factory reset** (updated)       | Since log 94, refused in its own sentence for each: a **Library sync**, an **Import from spreadsheet** and a **Fetch details**.                                                                                                                                                                                                                                                                              |                                                |

## Relationships

- A **Relocate** changes one **Library folder**'s path and nothing else; its titles, **Left-out videos** and **Fill records** follow its id (new, log 90).
- A **Library folder** has at most one **Library sheet**, which is a **Foreign sheet** or this library's own; a run that reads a Foreign sheet makes it its own (new, log 90).
- A `no-row` **Problem** is only ever about a film the library doesn't hold (new, log 90).
- A **Playlist** holds any number of **Playlist items**, each naming exactly one **Movie**, **Series** or **Season**; a title can be in any number of playlists (new, log 89).
- A **Playlist** has at most one **Playlist cursor**, on one entry of its own **Playlist queue**; the seconds are always the title's **Resume position**, so a film has one place however it is opened (new, log 89).
- An **Episode** is in a **Playlist queue** once per item that holds it, so twice when its **Series** and its **Season** are both in; the cursor's item key tells the two apart (new, log 89).
- Every change of a playlist's items through a menu or a **Pick**, and its delete, raises one **Undo notice** that puts the whole **Playlist** back, cursor included; any newer edit takes it off (new, log 89).
- A **Watch mark** covers episodes of exactly one **Series**, in one request that writes all of them or none, and is answered with the changed episodes' earlier **Watch states** (new, log 88).
- Every **Watch mark** from a **Menu** raises an **Undo notice**; the **Watched button** and the **Movie detail page**'s check raise one only when the press costs a **Resume position** (new, log 88).
- At most one **Watch mark** can be undone at a time: a new mark on the page takes the last **Undo notice** off (new, log 88).
- Under **Lead genre only** a title with genres is in exactly one **Genre row** per tab, its **Lead genre**'s; a title with none is in the **Other row**, as before (new, log 81).
- A star strip and its **Score label** read the same **Points**: each star fills `starFill` of itself and the label prints the same value, so a strip can never fill past the number beside it (new, log 82).

- A **Genre chain** starts at the **Genre page**'s own **Genre**, then the **Second genre** and the **Third genre** as far as they are picked; each **Then pill** offers only the **Next genres** of the chain before it (new, log 80).
- A **Delete** takes exactly one title out of FamilyFlix: its rows and its managed folder, and never an **Original**. For a title with a **Linked video** that is the link alone, and each video is recorded as a **Left-out video**; a copied title's Managed copy goes, and its original in its **Library folder** stays, as a Left-out video (updated, log 52).
- A **Left-out video** belongs to exactly one **Library folder**; a **Library sync** skips it, and **Bring back** forgets it (updated, log 94).
- An **Other row** holds every **Movie** with no **Genre**; a Movie is in at least one **Genre row** or in the Other row, never in neither (new).
- A **Library title** has exactly one **Details state**; **Clear details** turns `matched` or `own` into `none`, and keeps the title, its files, its watch state, its **Rating** and its heart.
- A video has zero-or-more **Audio tracks**; exactly one plays at a time. It opens on the one in the **Audio choice**'s language, else the **Preferred audio language**'s, else the file's default, else the first — and only its first track can be **Direct play**.
- An **Episode** has at most one **Still**, and the Still has exactly one **Still source**. A Sync takes a **Frame still** only for an Episode with no Still that TMDB offers none for, and replaces it when TMDB later offers one.
- A **Library folder** has zero-or-more titles (**Movies** and **Series**) recorded against it; a title has at most one Library folder, and none once its folder is removed or when it was added by hand.
- A **Folder scan** walks every reachable **Library folder** in the order added and is one **Current run**; a spreadsheet import reads every listed Library folder too (log 40), and no typed root joins the list.
- (Retired, log 58) A **Sync** wrote at most one **Metadata sheet** per **Library folder**, and a title's `poster.jpg` only into its own folder.
- A **Library folder** holds zero-or-more **Title folders** and exactly one **Library sheet** in its **Meta folder**; a **Title folder** is exactly one title, and a title has at most one Title folder, its **Source folder** (new).
- A **Library sheet** has exactly one **Sheet dialect**, kept across every rewrite; a sheet the **Sheet reader** refuses is never rewritten (new).
- An **Export** and a **Library sheet** name a title by one **Folder key**, its **Source folder**; an upload into a never-scanned **Library folder** reads that folder's Library sheet before the upload (new, log 61).
- A **Library sheet** holds one row per **Movie** and **Series** recorded against its folder with a Source folder, and one per **Season** and per **Episode** of each series; every row carries its **Folder key** (new).
- The **Layout fill** only adds, the **Library sheet writer** only rewrites the Library sheet, and an **Export** only adds its own new folder: the only three writers into a Library folder (new). Since log 79 the Layout fill also replaces an art file it wrote whose **Fill record** shows it unchanged (**Replaced art**).

- A **Form job** has exactly one **Form kind**; the series kind holds one **Episode list** of one-or-more **Episode file rows**, each with exactly one video and zero-or-more **Subtitles**.
- One series save writes one **Series**, its **Series folder** and every **Episode** in one transaction, or nothing.
- A **Movie** has zero-or-more **Genres** (ordered; `genres[0]` is the primary tag) and zero-or-more **Subtitles**.
- The **Browse home** shows the **Continue Watching row**, then the **Favorites row**, then one **Genre row** per **Genre** with ≥1 **Movie**; each row contains one **Card carousel** capped at 15 cards.
- A **Card carousel** holds **Poster cards** or **Continue cards**, never both — decided by its **Carousel variant**.
- A **Poster card** renders one **Movie** or **Series** via its **Card view model**; it shows the **Poster** when present, else the **Default poster**.
- A **Continue card** renders one **In-progress** **Movie** via its **Continue view model**; it shows the **Poster** when present, else the **Default poster**, and opens the **Movie detail page**, not the player. (**Retracted**: it used to always draw the **Gradient fallback**.)
- A **Genre row**'s **View all** count is the **Genre**'s full **Movie** total (`listGenres()`), independent of the 15 cards shown; the **Continue Watching row** has no **View all**.
- A **Movie** has exactly one video **Stored path**, and at most one **Poster** and one **Backdrop** — all three under its own **Movie folder** in the **Managed media directory**. (**Retracted**: they used to be **referenced in place** under the **Library root**.)
- A **Movie**'s **Status** is derived from **Watched** + **Resume position** — never stored.
- A **Resume label** is derived from **Resume position** + runtime; it is built in the mapper, never inside the **Continue card**.
- A **Rating** belongs to exactly one **Movie**; it is **Unrated** until someone sets it from a **Rating picker** — on the **Movie detail page** or in the **Movie form**. **TMDB** never seeds it: the **TMDB score** is a separate column beside it (log 23).
- A **Rating picker** in the **Movie form** is the same control with a different destination: on the detail page it is a **Single-signal write**, in the form it is one field of the whole-record save. Same percent, same **Half-star segments**, same **Rating preview**.
- A **Rating picker** writes exactly one **Movie**'s **Rating**, through `POST /api/movies/:id/rating` → `setRating` — a **Single-signal write** beside **Favorite**'s and **Watched**'s, never through `updateMovie`.
- A **Half-star segment** is the unit a **Rating picker** sets in; ten of them cover the 0–10 scale, so the picker can express every **Rating** except a literal `0` — clicking the current value's segment means **Unrated**, not nought.
- The out-of-five number beside either star strip is derived from the fill percent, never stored and never computed twice: `toStarLabel` rounds to the nearest **Half-star segment** and prints one decimal, so `StarRating` reading `4.0` and a **Rating picker** reading `4.0 / 5` can never disagree about the same **Movie**.
- A **Rating preview** belongs to one **Rating picker** and never leaves it; nothing outside the component ever sees an uncommitted **Rating**.
- One **Movie** maps to exactly one **TMDB** entry (`tmdb_id`); in v1 one **Movie** = one video file (no **Editions**).
- The **Movie detail page** renders exactly one **Movie** via its **Detail view model**; every display decision (which **Meta segments** survive, the **Runtime label**'s wording, the **Play label**, whether there is a **Credits row**) is made in `detailView()`, never in the component.
- A **Meta segment** that is absent takes its separator with it — the **Meta line** never renders a dangling `·`.
- **Unrated** renders as five empty **Rating picker** stars labelled `Not rated` on the **Movie detail page** (**retracted**: it used to be an absent **Meta segment**), and as five empty stars with no numeric value on a **Poster card**. Neither surface prints `0.0` for it.
- A **Library query** produces exactly one **Home payload**; all three **Home sections** are built from it, so they **narrow** together. They do not all **order** together: the **Continue Watching row** pins `last-watched` and the other two follow the query's **Sort order**.
- **Last watched at** belongs to exactly one **Movie** and is stamped only by watching it (`setResumePosition` or `markWatched`); an _Undo_ puts the earlier stamp back. It is why the **Continue Watching row** can be ordered by when the family last watched something rather than by when the **Movie** was added, and it is deliberately not `updated_at`: rating or favoriting a **Movie** must not move it up the resume queue.
- A **Favorite** **Movie** appears in the **Favorites row** _and_ in every **Genre row** it is tagged with — several **Poster cards**, one **Favorite**. Toggling any one of those hearts moves all of them, in a single state update.
- The **Favorites row** renders the **Favorite** members of what its **Home section** loaded, not the section itself: un-favoriting hides the card at once while the **Movie** stays in state, which is the only way an **Optimistic save** can put it back when the write is refused.
- The **Favorites row** and the **Continue Watching row** have no **View all**, and no page behind them; only a **Genre row** does.
- The **Continue Watching row**, the **Favorites row** and a **Genre row** are all one **Row section** with a different heading, icon and action — three shelves, one piece of chrome.
- The **Search bar** and the **Filter dropdowns** only ever _write_ a **Library query**; everything that renders reads the **Settled query** from the URL, so no screen owns it.
- A **Filter dropdown** holds one **Filter option** per choice, exactly one of which is selected; `All Genres` and `All ratings` are the options that mean "unset".
- A **Genre row**'s **View all** count comes from the **Genre list**, not the **Library query** — it stays the **Genre**'s true total even when the row shows three matches.
- **No results** and "Your library is empty" are different **Load messages**: the first means a **Library query** matched nothing, the second means there are no **Movies** at all.
- One **Genre page** shows exactly one **Genre**, named by the route rather than by a **Genre filter**; a **Genre query** therefore has two parts where a **Library query** has four.
- A **Genre query** produces exactly one **Genre payload**, and both the **Genre count label** and the **Library grid** are built from it — the header can never disagree with the grid below it.
- A **Genre total** comes from `listGenres()`, never from the **Genre payload**'s `movies.length`; the two are equal only when nothing narrows the grid.
- A **View all** carries the **Sort order** to the **Genre page** as the **Carried sort**, but never the **Search text** — the **Genre header**'s **Search bar** starts empty.
- `features/library` is grouped **by screen**, not by kind: `home/` holds the **Browse home**'s units, `genre/` holds the **Genre page**'s, and what both draw on stays at the top of the feature — the **Browse load**, the **Optimistic save**, the **Card carousel**, the **Library grid**, the shared skeleton card and the retryable failure. A third browse screen gets a third folder, not a third copy.
- Both browse screens run one **Browse load** each, and both hold the **Skeleton latch** and the **Optimistic save** by using the same two hooks rather than by restating them.
- A **Minimum rating** exists only in a **Library query**. The **Genre header** has no rating **Filter dropdown**, so the **Genre page** applies no rating floor at all.
- A **Library grid** holds **Poster cards** only — never **Continue cards**, and never a **Card carousel**; it is the uncapped counterpart of a **Genre row**.
- Every **Search bar** in the app gets its debounce from **Settled text**; there is exactly one such behavior, whatever the screen.
- One **Movie** takes exactly one **Playback path** per request, decided fresh from **ffprobe** rather than stored — the same film can **Direct play** today and **Transcode** tomorrow if the **Playback component** is replaced.
- **Direct play** needs no **Playback component** at all; **Remux** and **Transcode** cannot happen without one, which is why the **Installer** carries one as the **Default component** rather than waiting for the maintainer to supply it. An **absent** component is therefore a reduced app, not a broken one: MP4s still play, and everything else is a **Player notice**.
- A **Stream offset** exists only on **Remux** and **Transcode**. **Absolute position** = **Stream offset** + **Element time** on those; on **Direct play** the two are the same number and the offset is always 0.
- The **Scrubber** reads duration from the **Playback read** and position from **Absolute position** — never from `video.duration` or **Element time**, either of which is a lie on a stream path.
- A **Playback read** is per-open, not per-seek: it is what a **Stream offset** is measured against, so re-fetching it after a scrub would re-anchor the **Scrubber** to the stream instead of to the **Movie**.
- A **Subtitle** is a file on disk; a **Cue list** is what the server parses it into; a **Cue** is one line of that list. Nothing downstream of `parseSubtitle` knows whether the file was `.srt`, `.ass`, `.sub` or `.vtt`.
- One **Movie** has zero-or-more **Subtitles**, of which at most one is the **Subtitle track** at a time, and it renders through exactly one **Subtitle overlay**.
- A **Movie** or **Episode** with two or more **Subtitles** draws a **Subtitle picker**, one item per Subtitle (each with exactly one **Subtitle label**) plus _Off_; with one, the CC pill; with none, nothing. A sitting holds at most one **Subtitle choice**, and a language there opens the next episode on, in that language where a Subtitle has it, else on `preferredSubtitle`'s track (log 50).
- **Format support** is derived — Chromium's native set ∪ what the **Playback component** reports — never a hand-maintained list, which is what makes the CodecManager rows true rather than decorative.
- Exactly one **Watch reporter** runs per open **Player**, and every **Watch tick** and every crossing of the **Finish threshold** comes from it — the **Scrubber**, the ±10s buttons and the keyboard all report through the **Player** rather than writing anything themselves, which is what keeps "opening a film writes nothing" a single rule rather than one per control.
- A **Watch tick** writes the **Resume position** and therefore stamps **Last watched at**; the first tick is the earliest moment opening the **Player** can affect the **Continue Watching row**.
- Crossing the **Finish threshold** dispatches to `markWatched`, which clears the **Resume position** — so a finished **Movie** leaves the **Continue Watching row** by the same rule a manually-ticked one does.
- **Chrome** and **Idle** are one state, not two: **Idle** _is_ **Chrome** hidden, and any mouse movement ends both.
- One **Movie form** save writes exactly one **Movie**, whole — every field and every **File slot** in one request. It is the only write in the app that is not a **Single-signal write**, and the only one that moves bytes.
- A **Picked file** becomes a **Stored file** exactly once: on save, when its bytes land in the **Movie folder** and its **Stored path** is written to the **Movie**. A save that fails leaves neither — the files that request wrote are removed.
- A **Movie folder** is named once, from the title and year at creation, and is reused by every later edit — so a renamed **Movie** keeps its folder, and the **Managed media directory**'s names can drift from the library's.
- The **Genre pool** is what the **Movie form** offers; the **Genre list** is what the **Filter dropdown** offers. A **Genre** appears in the pool from the moment migration #1 seeds it and in the list only once a **Movie** is tagged with it.
- A **Movie form** in an **Edit context** and the **Movie detail page**'s **Rating picker**, heart and **Watched** toggle can write the same **Movie**; the form's save goes through `updateMovie`, the three controls through their own mutators, and `updateMovie` deliberately applies none of their side-effect conventions.
- A **Delete** removes exactly one **Movie**: the row first (its **Genre** tags and **Subtitles** by cascade), then its **Movie folder** under **Best-effort cleanup**. It is opened only from the **Danger row** of the **Edit menu**, confirmed only in the **Delete dialog**, and lands the **Maintainer** one step back in history.
- The **Delete dialog** is a **Modal**; the **Edit menu** owns whether it is open. **Menu** and **Modal** are the app’s two dismissal contracts, and neither leaks: the menu has closed and returned focus to ⋯ before the dialog takes it.
- A **Library folder** is never written by a **Delete**; only the **Managed media directory** is ours to remove from. Since log 58 its three writers are the **Layout fill** (after an add, an edit and each title's **Sync**), which only adds what is not there (since log 79, or replaces art it wrote whose **Fill record** shows it unchanged); the **Library sheet writer**, which only rewrites `Meta/familyflix-library.csv`; and an **Export** whose **Export destination** is a Library folder, which creates its own new **Export folder** (log 31). The two **Write targets** of a Sync are retired.

- An **Import from spreadsheet** reads exactly one **Sheet** and walks every listed **Library folder**; the server holds at most one **Current sync**, and a start while one runs is refused (log 94).
- A **Sheet row** ends as exactly one of: a **Match** (imported during **Importing**), **Already in library** (skipped), skipped for having no title, or a **Problem**. A **Source folder** no row claimed is a **Problem** too (`no-row`).
- A **Match** becomes a **Movie** by the **Movie form**'s own sequence — reserve a **Movie folder**, **Copy-in** each file, **Derived runtime**, `addMovie` — and a throw partway rolls the folder back and files a `failed` **Problem**.
- A **Problem** leaves the **Review step** exactly once: by **Resolve** (a hard one imports; a soft one is edited) or by **Dismiss**. _Skip_ and _Skip this one_ are both **Dismiss**.
- A **Found file** exists only inside **Import context** and only under the **Current run**'s **Library folders**; the resolve route refuses any path outside it, the way `mediaFilePath` refuses any **Stored path** outside the **Managed media directory**.
- A **Sync** runs as at most one **Current enrichment run** at a time; it covers one **Enrichment scope** and writes only its chosen **Enrichment fields**. Every title in it ends **Confident** (written), as a **Decision**, or with no result logged.
- A **Decision** leaves the review exactly once: by a pick, a search then a pick, _Apply choices_, or **Dismiss** (_Skip_, _Keep all mine_).
- A **Movie** or **Series** settled by a **Sync** carries a `tmdb_id`; the next **Sync** fetches it by that id and never searches for it again.
- The household **Rating** and every watch state are outside **Enrichment**: no **Sync** reads or writes them.
- A **Source folder** is read and copied from, never removed, and written to only by the **Layout fill** adding a file whose slot is empty (log 58; was a **Write target**'s `poster.jpg`), or, since log 79, replacing art it wrote whose **Fill record** shows it unchanged; a **Movie folder** is written to and removed, never read from as a source. The two never share a path.
- **Bulk import** commits a **Match** the moment its copy finishes; the **Review step** never holds a confident match back — it lists **Problems** only.

- An **Export** writes every **Movie** and **Series** into the **Titles sheet** and every **Episode** into the **Episodes sheet**; the **Sheet writer** and the **Sheet reader** are mirrors, and the reader ignores the columns it does not know, so an **Export file** read back by **Bulk import** yields one **Sheet row** per title — every one **Already in library**, so a re-import of an untouched export adds nothing.
- The **Export dialog** is a **Modal** opened by the **Library section**, the way the **Delete dialog** is one opened by the **Edit menu**; the section holds whether it is open, the dialog holds everything else. It is the one place a feature composes another feature's organism — never its hook, never its wire.
- An **Export** has no run and no cancel: one request, one **Export folder**, and **Export ready** only once the server has written it; a write that breaks partway removes the folder it created. There is no **Current run** to re-attach to.
- Every file in an **Export folder** is read out of managed storage through `Media.readStored`; `media/` stays the only reader of the **Managed media directory**.
- The **Export summary** and the **Export file** are two reads of one library at two moments; the count on the _Folder name_ label row is not a promise, and the done copy repeats it rather than counting the file.

- The **Settings hub** draws six **Settings groups** (the **Display group** joined in log 27); the Library group is **Action rows**, the other five are one **Section card** each. A control whose mechanism does not exist — _Change…_ — is not drawn, the way the **Export** row was not drawn until its dialog existed and the _Add a codec pack_ zone was not drawn until `16-component-upload`; only a control the prototype itself marks **Coming soon** is drawn disabled.
- The **Codec report** draws exactly the **Format catalogue** ∩ what `capabilities(component)` reports, in catalogue order; a row is **Built-in** or **Installed** and never "unsupported", because absence is how the report says so.
- Every **Installed** row exists because of the one **Playback component**; none has a size or a remove, and all of them change together when the **Component swap** replaces it. The size and the remove are the **Component row**'s, which is one row because there is one component.
- A **Setting** lives in SQLite beside the **Movies**, is read by the **Settings hub** and the **Player** through one `fetchSettings`, and is written by a **Single-signal write** per key. The **Preferred subtitle language** is the only key today; the **Auto-on toggle**'s is the roadmap's.
- The **Preferred subtitle language** is chosen from the **Language pool** but not constrained to it, exactly as a **Subtitle**'s own language is.
- The **Storage report** and the **Export summary** count the same `countMovies()`; **Space used** counts bytes on disk, so the two can disagree by a **Stranded folder**.
- The **Component slot** is read first, then `FAMILYFLIX_FFMPEG_PATH`, then `PATH`: an **Uploaded component** wins over the **Default component**, and a remove falls back to it — which is why the default is never removable and never overwritten.
- A **Playback component** arrives as two **Component binaries** in one gesture and is refused as a whole if either is missing, stray, or will not run; the **Component swap** happens only for a **Verified component**, and only when nothing is running the pair on its way out.
- `createPlayback(mediaPath, slot)` reads `slot.current()` per request, so the next Play after a **Component swap** decides over the new component with nothing cached to clear; `Playback.capabilities()` reports `slot.info()` beside the rows, and both component routes echo that report.
- The **Codec report** draws the codec rows, then one **Component row**, then the **Component drop zone**; the **Codec summary** counts the codec rows only. The row and the zone are inverses: the zone puts an **Uploaded component** in, the row's ✕ takes it out. _(Order superseded by `26-codecs-page`: on the **Codecs page** the **Component row** and the zone come first, and the **Formats group** follows.)_
- The **Settings hub** shows the **Codec report** only as the **Codecs row**'s line. The report itself is the **Codecs page**'s, one push away. Each screen reads `GET /api/playback/capabilities` on mount, so an upload on the page shows in the row on Back without a shared cache.

- An **Update check** runs once per launch and on every press of _Check for updates_; only the pressed one ever speaks, and only one that got an answer advances **Last checked**.
- An **Update check** does not produce an **Update offer** — it reports that one is coming. The offer exists when the bytes have landed, which the **Update status** pushed by `onStatus` announces and what `current()` still says on the next mount.
- The **Software update** row and the **Update offer snackbar** are two views of one **Update offer**: the row is where the maintainer goes, the snackbar is what finds the family. Both press the same `install()`, and both see the **Update status** turn `installing` whichever was pressed — the snackbar retracts itself on it.
- The **Snackbar stack** is app-level, because its callers are not in one place. Its first caller is **Enrichment** (log 23 Q9) — the key test, a Start with no key, a pick, an apply and a search — not the **Software update** flow log 18 expected; none of the six that once refused one is reopened to give it work.
- A **Snackbar notice** goes on the **Snackbar stack** and comes off it three ways: its ✕, its own action (which dismisses before it runs), or `dismiss(id)` from the caller that raised it. An **Actionable snackbar** comes off no other way; everything else also comes off at 5s.
- The **Offered version** names an **Update offer**; the **App version** names the running build; the **Seen version** names the one before it. Only the middle one is baked into the bundle.
- **Software update** cannot be drawn without an **Update bridge**, and the bridge cannot exist without the Electron shell — the same rule that kept _Change…_ and the _Add a codec pack_ zone off the page, read one initiative ahead.
- An **Install** from **Update now** runs the **Ordered shutdown** before it hands over to the **Installer**, so an update never interrupts a database write; the quit path already gets this from the quit gate.
- A **Release** reaches the family only once its **Draft release** has passed the **Package smoke** and been published; the **Release feed** is the published ones and nothing else.

- A **Back-to-top** is made of a **FAB**, and a **FAB** is made of an `IconButton` — three rungs, none skipped. Only the middle one is presentational to the last prop; the top one owns the **Scroll threshold**, the listener and the press.
- **Back-to-top** belongs to the **Chrome**, not to the **Browse home**'s feature: `MainLayout` lends it the body's ref the way it already lends the same ref to scroll restoration, and holds no state for either.
- The **FAB** and the **Snackbar stack** share the bottom-right corner, and the stack is above; a **Snackbar notice** covers the **FAB** while it is up, as the prototype draws both. Since log 87 the home raises one per title **Removed from Continue**.

- Every screen leaves by the **Back rule**, and the **Back rule** is one hook: `useGoBack(fallback)`. A **Leaving** is a **History step** unless it is a **Fresh home**; a **Landing** is taken only when there is no history to step through.
- The **Player** lands on its **Movie detail page**; Bulk import lands on the **Settings hub**; the **Movie form** lands where its **Form context** came from — the **Review step**, the movie, or Settings. Three callers pass a **Landing**; the rest take the library.
- A **History step** is what makes `useRestoredScroll` hold across a **Leaving**: the entry stepped onto is the entry remembered. A push of the same URL would be a new entry with nothing remembered.
- Every interactive surface is a **Control** or a **Card**, never both: a **Control**'s **Hover** never adds a shadow, a **Card** never recolours its fill. The **Chip**'s 1px rise, the `IconButton`'s 1.06 swell and the **FAB**'s lift are the prototype files' own, and make none of them a **Card**.
- An `IconButton` extension inherits its primitive's **Press**, **Focus ring** and transition, and draws its own **Hover** — writing none of the three, even when its **Hover** writes `transform`, because the **Press** out-ranks any **Hover**. Only one whose press differs (the poster heart's `scale(.92)`) or that positions with `transform` (the carousel arrow, which also restates it in its **Hover**) writes its own **Press**, at the primitive's doubled rank.
- The **Accent scale** is derived from the one accent in `colors.ts`: `theme.colors` carries all six names, `colors.ts` spells one.

- A **Series** has one or more **Episodes**, and every **Episode** belongs to exactly one **Series** and one **Season** of it; `(series, season, episode)` is unique. A **Season** exists exactly as long as one **Episode** carries its number.
- An **Episode** is **Watched**, **In-progress** or unwatched by the movie's own derivation. A **Season** is complete when all its **Episodes** are watched; a **Series** is watched when all its **Episodes** are. Neither is stored.
- A **Series** enters the library only through **Bulk import**, one **Show folder** at a time; a second run over the same folder adds only the **Episodes** the **Series** lacks. There is no form for a **Series**, and no **Delete**.
- A **Show folder** is matched to a **Sheet row** by the movie's **Title key** rule; the row's _Director_ is read as the creator. A **Show folder** no row names still imports, under its folder's name.
- The **Player** plays one **Playable** at a time. For an **Episode**, its **Landing** is the **Season page**, and the **Up next card** moves it on by a **Sideways move**, never a push.
- The **Next episode** is answered once, on the server. The **Series page**'s _Resume_, the **Season page**'s _Resume_ and the **Episode continue card** are three readings of it.
- The **Series tab** and the Movies tab share one **Library query**; the **Library tabs** clear its **Search text** on a switch and keep the rest.

- The **Desktop shell** runs exactly one **Server process** and one window. The window reaches the server only over **One origin**, never through the shell. The shell's only conversation with the server is the **Shell handshake**.
- The **Installed app** and an **Unpackaged run** never share a library, a lock or a `localStorage`: the first keeps its data in `userData`, the second in the repo.
- The **App mark** is the **Wordmark** reduced. It never appears inside the app's own screens, where the **Wordmark** is drawn.
- One **Installer** puts down exactly one **Packaged layout**. Uninstalling removes the layout and never the **Installed app**'s data, so a reinstall opens on the same library.
- **Shell paths** are read once per run, beside the **Shell mode**, and every path main hands the **Server process** comes from them.
- **Open folder** opens exactly one folder, the **Managed media directory**. The renderer never names a path for main to open (log 35).
- Every **Shell mode** runs the **Electron-ABI binding**. The repo's `node_modules` binding belongs to Vitest and `npm run dev` alone.
- The **FFmpeg pin** is the **Default component** of the **Installed app**. An **Uploaded component** in the **Component slot** still wins over it on the next Play.

- **Ultrawide margins** is a **Setting** like the **Preferred subtitle language**: one row in `settings`, one **Single-signal write**, read in the one `GET /api/settings`. It is held app-wide by `DisplayPreferenceProvider` rather than by the **Settings hub**, because the **Content frame** has to follow a flip at once.
- Exactly one **Content frame** exists, in `App/`. Every route renders inside it except the player's two, and no layout or page knows it is there. The **Snackbar stack** sits at its bottom-right corner, while a **Modal**'s scrim still covers the whole window.
- A title has a **Poster** or draws the **Default poster**, never neither: a **Poster path** whose file will not load shows the **Gradient fallback** through it.
- The **Default poster** never makes a title **Full details**, so _Only what's missing_ still syncs it.
- An **Episode continue card** draws its **Series**' **Poster** and its **Series**' **Gradient fallback**, the same colours as that series' **Poster card** and **Season cards**.
- The **Wordmark** appears inside the screens (the header, the About card, the **Default poster**); the **App mark** never does.
- A **Single-title Sync** belongs to exactly one **Movie**. Opened for a film, the flow re-attaches only to that film's run. A **Waiting run** is let go by Start. A _running_ Sync is never let go, so Start's `409` raises _A sync is already running._
- The **Movie detail page** and the **Series page** each draw exactly one **Detail backdrop**; it holds one **Backdrop** (or its **Gradient fallback**) and one **Backdrop veil**. A **Poster surface** never draws one.
- A **Factory reset** erases the database before the **Managed media directory**, never after: a file that will not go is a **Stranded folder** that **Space used** shows, while a row whose files are gone would be broken. Every table is either erased or kept by name, and a table that is neither fails the guard (log 37 Q1).
- An **Export** asks for one **Export name** and makes one **Export folder**; the two differ only when the name was taken and the folder is numbered. Every refusal of `POST /api/backup` names one field, the **Export destination** or the name, and the dialog draws it under that field alone (log 36).

- A **Series** has at most one **Season poster** per **Season** number, and season 0 never has one. A row outlives a renumber or a removal of that season's episodes: it belongs to season N of the show, not to the files numbered N (log 39 Q10).
- A **Season poster** is filled by a **Sync** only, through **Enrichment**: never by the **Movie form**, never by **Bulk import**. It does not count toward **Full details**. Since log 58 a scan also reads it from a **Season folder**'s **Images folder**, the **Layout fill** writes it there when the slot is empty, and it travels in an **Export** under _Images_ as `Season 02/Images/poster.<ext>` (was `seasons/S02.<ext>`, with no column).
- The **Season card** is not a **Poster surface**: with no **Season poster** it draws the series' **Gradient fallback**, never the **Default poster** and never the **Series**' **Poster**.

- A sheet run (log 40) reads every listed **Library folder**; a **Sheet row** reaches at most one held title, by its **Source folder** first, else by **Title key** and year, with or without a folder.
- A held title's **Sheet row** yields zero-or-more **Sheet fills** and zero-or-one `differs` **Problem**, which carries one-or-more **Sheet differences**.
- An `ambiguous` **Problem** carries two-or-more **Candidate folders**.

- A **Movie** and each **Episode** has exactly one video, **Linked** or managed; a **Series** may hold both kinds. A **Linked video** plays from exactly one **Library folder**, and a Library folder that one plays from cannot be removed (log 41 Q16).
- Every **Movie** and **Series** has one **Media folder**, linked or not; a linked title's holds everything but its video.
- **Already in library** never changes how a title's video is stored: a film an older version copied in stays a copy when a run finds it (log 94).

- A **Search ladder** has one to four **Search rungs**; a title's search stops at the first that answers a result, and **Confident** is read over that rung alone.
- A **Review step** has zero-or-more **Review groups**; each holds one-or-more **Problems** sharing a title, and at most one **Problem** per kind per **Source folder**, **Sheet row** or **Show folder**.
- A single-series **Sync** has one **Season choice** per **Season** on disk.
- A title has at most one **Rating** and at most one **TMDB score**, in two columns; its **Shown rating** is one of them or **Unrated**, never a blend. Nothing TMDB answers is ever written into `rating` (log 23, log 43).
- A **TMDB score** of `0` is no score: TMDB votes are 1–10, so `0` means nobody voted, and migration 13 stores it as `NULL`.
- A **Placed video** is a **Linked video** only under a listed **Library folder**; every **Found file** under one records its **Source folder**, so a **Folder scan** reads it as **Already in library**.
- A session has at most one **Launch entry**, and the **Start tab** acts on it alone; every **Landing** and **Fresh home** keeps its own destination, so bare `/` is always the Movies tab (log 49; the logo left the list in issue 509, the **Wordmark** being no control).
- A film with a **Missing video** is **Found again** at most once per scan, by evidence alone (its folder on record or the **Missing video** rule); _Found N titles_ counts it among every title found, held or new, and _Scan complete: N imported_ does not (log 51 follow-up).
- An action the user starts has one **Busy phase** at a time; its loader, a **Busy label** or a **Dialog loader**, is drawn only while it is `shown`, under **Loader timing**.
- A **Locked** dialog is a **Delete dialog** or the **Reset dialog**, never the **Clear dialog** or the **Export dialog**, which stay live while they work.
- A session draws at most one **Start-up splash**, in the shell only, and never a **Skeleton** and a **Logo loader** for the same wait.
- A run's **Missing check** reads only the held titles of the **Library folders** it read, so _Scan new folders_ never lists a title of a folder it did not walk, and an **Unreachable** folder's titles are never missing (log 66).
- A held title has at most one `missing` **Problem** per run, however many of its episodes are gone; **Take out** removes exactly what is missing, the whole title only when nothing of it is left (log 66).
- A gone title appears once: a film's Title folder left holding only its art is turned away by the walk, but its `missing` **Problem** stands in for the **Off-layout folder** one (log 66, found by the walk).
- A **Library folder** is a **New folder** until a run that walked it reaches review, by either start; a removed and re-added folder is new again. **Bring back** leaves its mark alone (log 54).
- A window session plays at most one **Welcome splash**, on its **Cold start**, in the place of the **Start-up splash**'s loader, which a **Slow start** alone draws (issue 509; log 55 had it after the splash, never instead).
- A **Welcome splash** always runs its **Welcome intro** whole unless skipped; it reaches the **Wordmark handoff** only once the header **Wordmark** is mounted, through the **Welcome hold** if it isn't yet.
- A **Release** carries exactly two **Platform builds**, one **Installer** and one **AppImage**, built from its one tag into its one **Draft release**; it is published only when both halves of the **Package smoke** pass, or as a **Windows-only release** when the Linux half alone failed (log 56 Q21).
- A **Platform build** carries its own platform's **FFmpeg pin** build as its **Default component**; the two pins share one FFmpeg version line (log 56).
- An **AppImage** run keeps exactly one **Menu entry**, pointing at that AppImage's current path; a Windows run or an **Unpackaged run** writes none (log 56 amendment).
- A **Tidy** moves one **Loose video** (or one loose show's episodes) and its **Companion files** into exactly one new folder it makes, named by the **Tidy folder name**; nothing on record names a file it moves, since a **Held video** and a **Left-out video** are never loose (log 57).
- A **Folder scan** files one **`loose`** Problem per **Tidy** its walk finds; a sheet run files none (log 57).
- A **Round trip** holds when every **Sheet column** a **Row type** has is taken by the scan and every **Path cell** names a file of the **Layout read**; neither alone is enough (log 59).
- A **New folder**'s **Library sheet** is never written; the run that marks it scanned writes it on close (log 59 Q20).
- A run that reaches review touches every **Library folder** its walk read, so a sheet a crash left behind catches up at the next scan (log 59 Q19).
- A sheet's path cell fills only a **Layout place** the Title folder left empty; the folder wins, and the `Video` cell is never read (log 59 Q14).
- A **Cold start** plays at most one **Welcome tune**, with its **Welcome splash**; a skip fades it over 150ms, and only a **Wordmark handoff** strikes its **Closing chord** (log 62).
- A **Library tab** has exactly one **Row view** at a time, the household's; the two tabs' are independent, and neither is in the URL (log 63).
- A sheet row has exactly one **Folder path** and one **Folder key**, its last segment; a path cell fills a place from the **Title folder** first and the **Sheet root** second, and the folder's own read wins over both (log 67).
- A row has at most one **Row phase** past `idle` at a time, and a review draws at most one loader per wait: a bulk press's **Busy button**, or each pressed row's **Busy row**, never both (log 69).
- A **Form skeleton** stands for one read of one job's record; once it answers, the form is drawn whole, or the add if the record is gone (log 69).
- A **Movie** and an **Episode** each have at most one **Video quality**; a **Series** has none of its own, only its derived **Series quality** (new, log 70).
- Every write of a video's runtime writes its **Video quality** from the same one probe; the **Quality sweep** writes the Video quality alone, and only where there is none (new, log 70).
- A **Busy row** draws at most one **Busy overlay**, only while its **Row phase** is `shown`, and the row under it is laid out as at `idle` (new, log 71).
- A **Busy button** has one width for all three **Busy phases**; a **Dialog loader** is drawn in exactly one card, its dialog's own (new, log 71).
- Every picture in the **Managed media directory** is within its **Art box** once its write or the next **Art sweep** has run with a component; a **Library folder**'s art is never fitted (new, log 72).
- A **Poster card** warms at most one **Detail backdrop**, its own title's; art TMDB gave once is never fetched again (new, log 72).
- The Genre dropdown checks exactly one row: the chosen genre's, else the **View row** of the tab's **Row view** (new, log 73).
- A browse header has exactly one **Header end**, on its first line or wholly on its second, never split between them (new, log 73).
- A **Library folder** holds at most one **Library sheet** the scan reads: `_meta/`'s when there, else the **Old Meta folder**'s; the **Meta move** happens at most once per folder and deletes nothing (new, log 74).
- A title has at most one **Media folder**; a **Late reserve** makes it at most once per Sync pass, Season choice, **Frame fill** or cut of the **Clip sweep**, and only once an image or a **Backdrop clip** is in hand (updated, log 92).
- A **Season choice**'s card draws at most one **Poster refusal**, its own season's (new, log 75).
- A form slot holds **Folder art** only while no file was picked into it by hand; a pick fills at most one Poster, one Backdrop, one Season poster per season and one Still per episode (new, log 76).
- A series has at most one **Frame fill** waiting; it takes at most one **Frame still** per Episode with no Still, and a Still that lands meanwhile wins (new, log 76).
- A **Poster** has exactly one stored picture, within its **Art box**, drawn by both its **Poster card** and its detail poster frame; there is no second, card-sized copy (new, log 77).
- An **Episode** has at most two **Neighbour episodes**, always of its own **Series**; each is the other's inverse, so _Previous episode_ undoes _Next episode_ (new, log 86).
- A title is **Removed from Continue** until it is watched again; a removal touches no **Resume position**, no **Watched** flag and no **Last watched at**, and removing an **Episode continue card** removes its whole **Series** (new, log 87).
- Each removal raises one **Undo notice**, which goes after 7s or when its body unmounts; the **Snackbar stack**'s own timing rule is unchanged (new, log 87).
- A **Player list** marks exactly one row, the title playing; in a show the row after it is always its next **Neighbour episode** (new, log 91).
- A **Movie** or **Series** has at most one **Backdrop clip**, cut from exactly one **Clip source**; it goes with its title's **Media folder**, and turning **Moving backdrop** off deletes none (new, log 92).
- A closed dialog, menu or snackbar has at most one **Exit**, and opening it again ends it; none delays what its closing does (new, log 93).
- A **Backdrop clip** plays at most twice in one visit to its page, whatever pauses it, and is then a **Settled clip** (new, log 93).
- At most one **Current sync** is live, whatever it reads; a **Fetch details** may run beside it (new, log 94).
- There is at most one **Last sync**, and the next run to finish replaces it, its unsettled **Problems** with it (new, log 94).
- Every video belongs to exactly one **Library folder**, so a folder with a title playing from it cannot be removed (new, log 94).

## Example dialogue

> **Dev:** "I'm adding `Northwind (2018)` by hand in the **Movie form**. I point
> the video **File slot** at the file in my **Library root** — does the **Movie**
> now point there too?"
> **Maintainer:** "No. That's a **Picked file** — the browser gives me its name
> and its bytes and flatly refuses to tell me where it is. On save we copy it
> into its own **Movie folder** and store a **Stored path** relative to the
> **Managed media directory**. After that the app owns its copy and my folder is
> just where it came from."
> **Dev:** "We used to say we **reference in place** and never copy."
> **Maintainer:** "We did, and it's retired. Every read route we've shipped
> resolves a **Stored path** under that one root and refuses anything outside it
> — a symlink out included. Reference-in-place stopped being true the moment the
> player could actually play something."
> **Dev:** "Then what does **TMDB** do here?"
> **Maintainer:** "Nothing. Not on this screen. I type the title, the year, the
> director, the cast. **TMDB** was only ever the answer to 'I can't hand-type
> twelve terabytes', which is a bulk-import problem — one film is thirty seconds
> of typing."
> **Dev:** "So the **Poster** is a **Picked file** too. And the **Backdrop**?"
> **Maintainer:** "There's no slot for one, so it stays empty and the detail page
> draws the **Gradient fallback**. Same colors either way, hashed off the
> **Movie** id, so it looks deliberate rather than broken."
> **Dev:** "The genre chips — do I only get genres that already have films in
> them?"
> **Maintainer:** "God, no — then nothing new could ever be the first of its
> kind. The chips are the **Genre pool**, all twelve. The **Genre list** is the
> other one, with the counts, and that's for the **Filter dropdown**."
> **Dev:** "And if I open the same screen from the ⋯ menu on a film?"
> **Maintainer:** "Same screen, **Edit context** — pre-filled, 'Save changes',
> and it drops me back on the film rather than the **Browse home**. The video's a
> **Stored file** at that point, so fixing a typo in the title moves no bytes at
> all."
> **Dev:** "On the detail page I've got a **Movie** with no year and no runtime.
> What does the **Meta line** show?"
> **Maintainer:** "Just the stars. A **Meta segment** we don't have doesn't get a
> placeholder, and it takes its separator with it — I never want to see a bullet
> floating with nothing on either side of it."
> **Dev:** "And if it's **Unrated** too — do the stars go with it?"
> **Maintainer:** "They used to. Not any more, now that they're a **Rating picker** —
> five empty ones and the words 'Not rated'. Empty stars reading '0.0' sounded like
> we'd watched it and scored it nothing; empty stars you can _click_ read as 'go on
> then'. And it's the **Unrated** ones I actually want to rate, so hiding the control
> on exactly those was backwards."
> **Dev:** "How fine can she go? Does clicking the left side of the third star mean
> two and a half?"
> **Maintainer:** "Yes — that's a **Half-star segment**, ten of them across the row.
> Hovering shows you what you'd get before you commit to it."
> **Dev:** "And if she mis-clicks? There's no undo."
> **Maintainer:** "Click the same **Half-star segment** again and it goes back to
> **Unrated**. Same as clicking the heart twice. It can't set a flat zero, mind —
> nought out of ten and 'nobody's said' are different things, and the only one worth
> a click is the second."
> **Dev:** "On the **Poster card**, then — **Unrated** still shows five empty stars?"
> **Maintainer:** "It has to, or the rows go uneven. But drop the '0.0' next to them.
> That's the bit that was making it look like a verdict."
> **Dev:** "I've got one sitting at `Resume · 52:00`. If I mark it **Watched** and
> then change my mind, do I get my 52 minutes back?"
> **Maintainer:** "No — marking it **Watched** clears the **Resume position**. That's
> right for finishing a film and wrong for 'I've seen this before', and we know it.
> Nothing writes a **Resume position** until the player ships anyway."
> **Dev:** "The ⋯ **Edit menu** only has one item in it."
> **Maintainer:** "That's fine. Delete isn't designed yet — there's no confirmation
> anywhere in the prototype, so it isn't shipping as a button that looks like it
> deletes and doesn't."
> **Dev:** "And Play, with no player built?"
> **Maintainer:** "A **Placeholder route**. Same as the detail page itself was until
> now — a real URL with a stub behind it, so the link is honest and the screen
> lands there later without anything having to change."
> **Dev:** "When Mum types 'com' in the **Search bar**, does the **Continue Watching
> row** stay put?"
> **Maintainer:** "No — it narrows with everything else. One **Library query**, one
> **Home payload**. If nothing she's part-way through matches 'com', that row goes
> too. Anything else would be the screen disagreeing with itself."
> **Dev:** "The Genre **Filter dropdown** says 'Drama 6'. Once she's typed 'com',
> does that 6 become 1?"
> **Maintainer:** "No. Those counts come from the **Genre list**, and that's the
> whole library, always. A list that reshuffles while you're reaching for it is
> horrible — and she'd never find the genre she wanted."
> **Dev:** "She picks Drama and **Minimum rating** `4+ stars`, and nothing comes back."
> **Maintainer:** "Then **No results** — but don't quote her back an empty search.
> She didn't type anything; the genre and the stars did it. Say the filters."
> **Dev:** "Last one: does the whole screen go back to skeletons on every keystroke?"
> **Maintainer:** "God, no. Skeletons on the first load only. After that the rows she's
> looking at stay on screen until the new ones are ready — she's reading them."
> **Dev:** "She's sorted the home A–Z and clicks **View all** on Drama. What order
> does the **Genre page** open in?"
> **Maintainer:** "A–Z. If I've just told the app how I want things arranged, going
> one level deeper shouldn't quietly undo it. The link carries it — that's the
> **Carried sort**."
> **Dev:** "Her search too? She'd typed 'com' on the home."
> **Maintainer:** "No. That box says 'Search in Drama' now — it's a different, smaller
> search. Starting it with someone else's word in it would be confusing."
> **Dev:** "The header says '12 of 214 titles'. Where does 214 come from — the 12 are
> what came back."
> **Maintainer:** "214 is the **Genre total**, the same number the row promised on the
> way in. If that shrank every time she typed, the two screens would be telling her
> different things about the same shelf."
> **Dev:** "She had **Minimum rating** `4+ stars` set on the home. Does that follow her
> into Drama?"
> **Maintainer:** "No — there's no star pill on that screen. A filter I can't see and
> can't turn off is worse than no filter. If I'm hiding half her Dramas, there has to
> be something on screen saying so."
> **Dev:** "And `/genre/Westerns` when we own no westerns?"
> **Maintainer:** "Just 'Nothing here'. Not an error — she probably bookmarked it back
> when we had two. Different from 'No matches', which means the **Genre** is there
> and her word missed."
> **Dev:** "New shelf. Can the **Favorites row** just be the hearts I can already see
> in the **Genre rows**?"
> **Maintainer:** "No — those rows stop at 15 each, and a **Movie** with no **Genre**
> gets no row at all. You'd quietly lose favorites. Ask the server for the
> **Home section**."
> **Dev:** "Does it narrow with the **Search bar** and the filters, like the
> **Continue Watching row**?"
> **Maintainer:** "Yes. Same **Library query**, same **Home payload**, same 15-cap.
> One screen, one question."
> **Dev:** "She un-hearts something from that shelf. Does the card go?"
> **Maintainer:** "Straight away — a shelf called Favorites holding something she
> just un-favorited is lying to her. But keep it in memory: if the save fails it
> has to come back."
> **Dev:** "That same film is in the Drama row below. Does its heart move too?"
> **Maintainer:** "It had better. It's one film. Two hearts telling her different
> things about it is exactly the sort of thing that makes her stop trusting the app."
> **Dev:** "And past the fifteenth favorite?"
> **Maintainer:** "Unreachable for now. There's no **View all** on that shelf and no
> page behind it in the prototype — so that's a prototype conversation, not
> something you invent while you're building."
>
> **Dev:** "The **Continue Watching row** is ordered `recently-added`. Dad started
> something last night that's been in the library for years — it's card fifteen."
> **Maintainer:** "Then it's the wrong order. That row answers 'what were we in the
> middle of', and `recently-added` answers 'what did Carlos import last'. It wants
> **Last watched at**, newest first."
> **Dev:** "Can I order by `updated_at`? It's already there."
> **Maintainer:** "No — I rate and heart things from the sofa. If giving a film four
> stars shoves it to the front of the resume queue, that row is telling me I watched
> something I didn't."
> **Dev:** "So a sixth **Sort order** in the dropdown?"
> **Maintainer:** "God, no. The menu has five and the prototype draws five. Nobody
> should be able to _choose_ this one — it's just how that shelf is."
> **Dev:** "But Mum sorts the home A–Z. Does the resume row go A–Z with everything
> else?"
> **Maintainer:** "It doesn't. Sorting is her saying how she wants to _browse_ —
> the resume row isn't a browse, it's the queue. Filter it with everything else, by
> all means: if she's searching 'com', a film she's part-way through that isn't a
> comedy has no business sitting up there. Narrowing is one question, ordering is
> another."
> **Dev:** "And the **Favorites row**? Does it pin an order too?"
> **Maintainer:** "No — leave that one following the sort. A shelf of favorites has
> no natural order for me to be annoyed you overrode."
>
> **Dev:** "Mum presses Play on an MKV. Chromium can't open the container at all."
> **Maintainer:** "Then it's a **Remux**. The picture and sound inside are fine —
> it's the wrapper it can't read — so the **Playback component** rewraps them
> without touching a frame. It's a file copy's worth of work."
> **Dev:** "And if it's HEVC with DTS?"
> **Maintainer:** "**Transcode**, and it'll cost us. But she gets a picture, which
> is the whole point. She should never learn what a container is."
> **Dev:** "So we upload a `.dll` to make HEVC play, like the prototype shows?"
> **Maintainer:** "You can't — the decoder's compiled into Chromium. What you'd
> actually be dropping in is the **Playback component**, a different FFmpeg build
> with more decoders in it. That's the honest version of that screen, and the rows
> above it should say what **Format support** we really have, not a list I typed."
> **Dev:** "She drags the **Scrubber** to 01:12:00 mid-**Transcode**. There's no file
> to seek in."
> **Maintainer:** "Then start a new one at 01:12:00 — that's the **Stream offset**.
> Just don't let the screen believe the element: the element thinks it's at zero, and
> the **Absolute position** is an hour and twelve minutes in. Everything the family
> sees is the second number."
> **Dev:** "Does that throw the subtitles out by an hour?"
> **Maintainer:** "It would if we let the browser time them, which is exactly why we
> don't. A **Cue** is stamped in **Absolute position**, and we draw it ourselves."
> **Dev:** "Speaking of — are subtitles on when the film starts?"
> **Maintainer:** "No. There's a toggle in Settings for that and it ships switched
> off and disabled. Turning them on by default would be shipping the roadmap by
> accident."
> **Dev:** "But the prototype's player has them on."
> **Maintainer:** "That's so you can _see_ the box in the mockup. Don't build the
> screenshot."
> **Dev:** "Dad opens a film, changes his mind, backs out after three seconds. Does
> that jump to the top of **Continue Watching**?"
> **Maintainer:** "God, no. Nothing's written until the first **Watch tick**, and
> nothing's written then either unless he's actually moved — that's the **Tick
> threshold**. Three seconds isn't watching something."
> **Dev:** "And when the credits roll and he wanders off?"
> **Maintainer:** "**Finish threshold**. Past ninety-five per cent it's watched, and
> it comes off the resume shelf on its own. Leaving a film he's finished sitting
> there at 'Resume · 2:04:00' forever is the thing that makes the shelf useless."
> **Dev:** "The **Scrubber** needs a total. I've got `runtimeMinutes` on the
> **Movie** — 118 minutes."
> **Maintainer:** "And what do you do with the ones where it's blank?"
> **Dev:** "…nothing. There's no total, so there's no bar to drag."
> **Maintainer:** "Then it's the wrong number. **ffprobe** is already reading the
> file to pick a **Playback path** — take the duration off that. That's the
> **Playback read**, and it's right even when the catalogue is."
> **Dev:** "So `runtimeMinutes` is what, then?"
> **Maintainer:** "It's what the **Resume label** says on a card. It's metadata.
> It's not how long the film is."
> **Dev:** "Last one. My machine has no FFmpeg on it at all yet."
> **Maintainer:** "Then MP4s play and everything else says so. That's a **Player
> notice**, not a crash. The app being half-useful is a state we're allowed to
> have — the app refusing to start isn't."
> **Dev:** "The ⋯ **Edit menu** finally has its second row. Red, like the prototype
> draws it. Does it delete on the click?"
> **Maintainer:** "No — it opens the **Delete dialog**. The prototype’s row just
> shuts the menu; that was a placeholder, not a decision. The dialog is the
> prototype’s own **Modal** with its own `danger` button. We amend the handoff
> with that, then build it."
> **Dev:** "And the files? The 12 GB copy we made when it was added?"
> **Maintainer:** "Gone — after the row. **Best-effort cleanup**: if Windows has
> the video locked because someone was mid-stream, the row still goes and the
> folder is **stranded**. A folder nobody can reach beats a film Mum can open
> and watch fail."
> **Dev:** "The family’s own folder — the one I picked the file from?"
> **Maintainer:** "Never touched. That’s the one sentence the dialog exists to say."
> **Dev:** "And if I press Delete twice from two windows, the second gets a 404."
> **Maintainer:** "**Gone is gone.** A 404 on a delete is the answer we wanted."
> **Dev:** "The Excel sheet. Mum's columns aren't going to be called what I
> called them."
> **Maintainer:** "They won't be, and I haven't looked either. Find the columns by
> **name** through a little synonym table, and only insist on a title. Whatever
> else is there is a bonus; whatever isn't recognised is ignored. If the first
> real run needs one more synonym, that's one line."
> **Dev:** "And the folder — do I walk the whole drive?"
> **Maintainer:** "One rule: a folder with a video in it is a **Source folder**,
> stop there. A folder with none, go down a level. That's how `Movies\Action\Die
Hard` gets found and `Die Hard\extras` doesn't become a second film."
> **Dev:** "Then I match rows to folders by name. 'The Lantern Keeper' against
> 'The.Lantern.Keeper.2019.1080p'."
> **Maintainer:** "By **Title key**, both sides. Strip the dots, the year, the
> quality tag, the accents. Equal key and an agreeing year is a **Match**, and a
> **Match** goes straight in. Two folders with that key, or only a folder that
> _starts_ with it — that's a **Problem**, and I look at it."
> **Dev:** "So the **Review step** isn't reviewing the import."
> **Maintainer:** "It's reviewing what the import couldn't do. Twelve hundred
> matches on a screen is a list nobody reads. Four **Problems** is a Saturday
> morning. The tile says 'matched confidently _and imported_' — believe the tile."
> **Dev:** "Ironwood has no subtitle file. Problem?"
> **Maintainer:** "No. A **Warning line** in the **Activity log**. Subtitles are
> optional on the form and half the collection has none — a **Problem** is a film
> that _isn't in the library_ yet. Missing a genre is the one soft exception: it
> goes in, and it's flagged, because a film with no genre is on no row of the
> home screen."
> **Dev:** "**Resolve** opens the form. But the form takes files from a picker —
> it can't be given a path."
> **Maintainer:** "It couldn't be, before. Now there's a run with a root, so a
> **Found file** is a path _under that root_, and the server will copy from
> there and from nowhere else. Same rule as **Stored path**, pointed at the other
> folder."
> **Dev:** "Copy. Twelve terabytes. Not move?"
> **Maintainer:** "Copy. **Copy-in** — `copyFile`, not a stream, so the OS does
> the work. A move is a second storage model, and a bug in it deletes my parents'
> films. Put the managed directory on the big drive and delete the originals by
> hand once you've clicked through the library."
> **Dev:** "I cancel halfway. What's left?"
> **Maintainer:** "Everything that finished is in. The run is gone, you're back at
> setup, and when you run it again the rows already in are **Already in
> library** — one log line each, no problem, no match. Cancelling costs nothing."
> **Dev:** "And TMDB? Every log for a year has said 'at bulk import'."
> **Maintainer:** "The prototype has no key field, no match step, no offline
> state. The sheet holds what I couldn't type and the folder holds the poster.
> Whatever TMDB adds on top is **Enrichment** — a later pass over a full
> library, if it ever earns a prototype. `tmdb_id` stays null."

> **Dev:** "The **Export** row on Settings says _Export to CSV_, but the
> **Export dialog** offers Excel too. Which is it?"
> **Maintainer:** "Both. The row's label is the prototype's and it opens the
> dialog; the **Format card** is where I pick. Whichever I pick, the server
> creates an **Export folder** — `familyflix-collection_08-10-2026` — in the
> **Export destination**, my first **Library folder** unless I type or browse
> to another. Inside is the **Export file**: the **Titles sheet**, films and
> series A–Z under the **Export columns**, and the **Episodes sheet**."
> **Dev:** "And the posters — are they in the spreadsheet?"
> **Maintainer:** "Beside it. With the _Images_ **Include toggle** on, each
> title gets a folder holding its poster, backdrop and stills, and the sheet's
> `Poster` cell is the path to it — `Heat (1995)/poster.jpg`. A CSV can't hold
> a picture, so neither format does. It never takes a video; that would be a
> backup of the whole library, not an export."
> **Dev:** "And the `142 titles` on the name row — where does that come from
> before anything is written?"
> **Maintainer:** "The **Export summary**. The dialog asks the server what it
> would write and where by default, and the same count is in the **Export
> ready** copy. If the summary never arrives the label is blank; I can still
> export."
> **Dev:** "So if I open that CSV in Excel, fix twenty years, and run **Bulk
> import** over it?"
> **Maintainer:** "It reads. The **Sheet writer** and the **Sheet reader** are
> mirrors — that's why a `Status` column now counts as the watched column. But
> every row is **Already in library**, so the run imports nothing; Edit is
> still how a stored movie changes. The round trip is a backup that can come
> back, not a bulk editor."

> **Dev:** "The **Codec report** — six rows in the prototype, and `ffmpeg
-decoders` gives me four hundred. Which do I draw?"
> **Maintainer:** "The **Format catalogue**: the codecs my parents' folder is
> actually made of — H.264, HEVC, VP9, AV1, XviD, AC-3, DTS, AAC and their
> friends — each with the name the prototype gives it and its **Container
> chips**. If the report has it, it's a row; if it doesn't, there's no row.
> Nobody needs to see `pcm_s16le`."
> **Dev:** "Each row has a size and a ✕. What's the size of HEVC?"
> **Maintainer:** "It hasn't got one. There's one pack in this app — the
> **Playback component** — and every **Installed** row came with it. A ✕ on
> _DTS_ that quietly took _HEVC_ with it would be a trap, so no row has one,
> and the size cell says what the prototype's built-in cell says: a dash. The
> component's own size and its remove are the **Playback component upload**'s
> to draw, when it draws the zone."
> **Dev:** "So the dashed _Add a codec pack_ zone —"
> **Maintainer:** "Not drawn. Same rule as the **Export** row before the
> dialog existed. The card keeps the prototype's sentence about adding a pack;
> the zone lands right under it."
> **Dev:** "_Preferred language_. The prototype offers four."
> **Maintainer:** "Sample data. It offers the **Language pool** — the same
> seven the **Subtitle row** offers, spelled once now in `src/types` — and
> the choice is a **Setting**: a row in SQLite, not `localStorage`. It's the
> household's preference and it travels with the backup. The player reads it
> and hands it to `preferredSubtitle`, which has been waiting for it since
> log 10."
> **Dev:** "And _Turn on automatically_?"
> **Maintainer:** "Drawn, disabled, **Coming soon** — the prototype's own
> words. It stores nothing. Auto-on is roadmap."
> **Dev:** "Storage says `18.4 GB of movies · 12 titles`. Where from?"
> **Maintainer:** "The **Storage report**: the absolute path of the
> **Managed media directory**, **Space used** as a walk over every file under
> it, and the same `countMovies()` the **Export summary** uses. If a
> **Stranded folder** is in there, the bytes count it and the titles don't —
> that's the first place one shows, exactly as we said it would."
> **Dev:** "_Change…_ and _Software update_?"
> **Maintainer:** "Electron's — a folder dialog and a move of the whole
> directory, and an updater. Neither exists, so neither is drawn. About is the
> brand row and the **App version**, which is `0.0.0` until packaging says
> otherwise. It's not a placeholder; it's the truth about this build."
> **Dev:** "The dashed zone under the **Codec report** — a parent drops a
> `.dll` on it, like the old prototype said."
> **Maintainer:** "Then it's refused, and the zone says so on its own line —
> that's the **Refused face**. What it takes is the **Playback component**:
> `ffmpeg` and `ffprobe`, both, in one drop. The server tells them apart by
> name — a **Component binary** is one or the other or nothing — and runs
> them before anything moves. A **Verified component** is one whose two
> `-version`s answered."
> **Dev:** "Where does it go? Over the installer's ffmpeg?"
> **Maintainer:** "Never. Into the **Component slot** — a folder under
> user-data that's read before the installer's and before `PATH`. An
> **Uploaded component** wins while it's there, and the **Default component**
> comes back the moment it's removed. Overwriting the installer's copy would
> leave nothing to fall back to."
> **Dev:** "And if Mum is mid-film when I drop a new one?"
> **Maintainer:** "The **Component swap** is a folder rename, and Windows
> won't rename a folder holding a running exe — so the first rename fails
> with nothing moved, and the route answers the **In-use refusal**. I stop
> the film and drop again. We don't kill her transcode to make room."
> **Dev:** "The prototype's rows have a size and a ✕. HEVC still hasn't got
> either."
> **Maintainer:** "Right — those belong to the one thing that has them. The
> **Component row** is the same row template, last in the list: _Playback
> component_, the two files as chips, `94.3 MB`, **Default** or **Uploaded**,
> and the ✕ only when it's uploaded. Press it and the rows it added go, no
> dialog — a drop brings it back."
> **Dev:** "So the zone's title still says _Add a codec pack_?"
> **Maintainer:** "On screen, yes — that's the family's word and the
> prototype's. In the code, the wire and this glossary it's a **Playback
> component**, and the **Upload state** is idle, busy or refused. There's no
> 'added' face: the report the route echoes is the feedback."
>
> **Dev:** "We're building the **Snackbar stack** next, and nothing in the app
> raises one. Isn't that the component-with-no-caller thing we refuse?"
> **Maintainer:** "It would be if nobody had said what it's for. The **Update
> offer snackbar** is written down to the word — _Update available_, info,
> **Update now**, persists. What's missing is Electron, and the stack doesn't
> touch Electron. So it goes first."
> **Dev:** "Then do I give it something to do meanwhile? The refused rating
> save reverts silently."
> **Maintainer:** "No. That one refused a snackbar because the prototype draws
> none there, and it still draws none there. Six screens said that. None of
> them reopens."
> **Dev:** "What do I hand `notify`?"
> **Maintainer:** "A **Snackbar notice** — variant, message, an optional title,
> an optional action. Say the whole word: a **Player notice** is the thing in
> the play circle, and I don't want two notices in one glossary."
> **Dev:** "And how long does it stay?"
> **Maintainer:** "One rule. It's an **Actionable snackbar** or it isn't. With
> an action it stays until someone deals with it; without one it's gone at
> five seconds. No duration argument — the second a caller can pass a number,
> that's two rules."
> **Dev:** "If the family press **Update now** on the offer, does it dismiss
> itself?"
> **Maintainer:** "The **Snackbar stack** takes it off and then runs the
> handler. `dismiss(id)` is still there for the other case — the maintainer
> installs from the row while the offer's still sitting in the corner."
>
> **Dev:** "Next is the **Back-to-top** button. I was going to build it on
> `Button` — you said the FAB consists of our button component."
> **Maintainer:** "The button that fits is `IconButton` — it's a circle with a
> glyph and a name, not a label with padding. Every round icon-only control in
> the app is `IconButton` wearing a face. The **FAB** is one more face."
> **Dev:** "And who decides when it shows? The prototype's page does."
> **Maintainer:** "The page we split. The body lives in `MainLayout`, so the
> **Chrome** mounts **Back-to-top** and lends it the body's ref — the same ref
> scroll restoration already borrows. Not a feature; there's no movie in it."
> **Dev:** "So `BackToTop` owns the **Scroll threshold** and the **FAB** owns
> nothing?"
> **Maintainer:** "Past 420 it's mounted, under it it's gone. The **FAB** never
> hears the number. And when the family press it, the body rides to the top
> and it unmounts on the way — no fade, no transition. The prototype draws none."
>
> **Dev:** "The player's Back pushes `/movie/:id`. Play, Back, Back — and
> I'm in the player again. I'll push with `replace` instead."
> **Maintainer:** "That still lands on a fresh entry. The **Back rule** is a
> **History step**: the entry behind, as it was left, scroll and all. Every
> **Leaving** is one — Back, Escape, a save, a Skip — through `useGoBack`."
> **Dev:** "And a deep-linked player, with nothing behind it?"
> **Maintainer:** "Then the screen's **Landing** — its movie. Pushed, so the
> movie has a Back of its own. The library's the default; the player, Import
> and the form pass their own."
> **Dev:** "Import's Finish and _Add to library_ go to `/` today. Steps too?"
> **Maintainer:** "No — those are the two **Fresh homes**. The prototype's
> `goBrowse()`: a new home at the top, the film on its shelf. They stay
> pushes. Two exceptions, named, and nothing else."

> **Dev:** "The spec says a `series`, `season`, `episode` trio. What goes in
> `seasons`?"
> **Maintainer:** "Nothing — a **Season** is a number on its **Episodes**.
> The row would only hold counts the episodes already answer."
> **Dev:** "The family finishes S02E04 at 95%. What does _Resume_ on the
> **Series page** play now?"
> **Maintainer:** "The **Next episode**: nothing's part-watched, so the first
> unwatched — S02E05. And the **Episode continue card** goes, because it only
> shows a part-watched one."
> **Dev:** "And in the player, E05 was already coming — the **Up next card**
> was counting down."
> **Maintainer:** "Then it plays, by a **Sideways move**: a replace. Back from
> E05 is the **Season page** they started on, not E04's player. Had they
> pressed _Cancel_, it stops at the end like a film."
> **Dev:** "A file called `Harbor.and.Vine.Bonus.mkv` in `Season 02/`?"
> **Maintainer:** "No **Episode tag**, so it's **Unplaced**: a **Problem**
> with Skip and no Resolve. Rename it `S02E09`, run the import again, and only
> that episode comes in."

> **Dev:** "Horizon hands the window an API URL through a preload. Same here?"
> **Maintainer:** "No. The **Server process** serves the renderer too, so it's
> **One origin**: every `/api` call, every poster and `BrowserRouter` work as
> they are. There's no preload until the updater needs one."
> **Dev:** "Then why not an ephemeral port, like Horizon?"
> **Maintainer:** "The volume lives in `localStorage`, and so will the **Seen
> version**. A new port is a new origin, and it would forget both every launch.
> The **Installed app** takes the **Shell port**, and only falls back when it's
> taken."
> **Dev:** "A loopback server with a fixed port. Can't any website post to
> it?"
> **Maintainer:** "Not past the **Loopback guard**: a foreign `Host` or
> `Origin` gets a 403. And the family close the window mid-film? The
> **Ordered shutdown**: stop the run, drop the stream, close the database.
> Five seconds, or the shell kills it."
> **Dev:** "The icon, the prototype doesn't have one."
> **Maintainer:** "It has the **Wordmark**. The **App mark** is its two F's in
> its two colours, amended into the handoff before anything uses it."

> **Dev:** "The family press **Update now** on the snackbar while I've got
> Settings open. What does the row do?"
> **Maintainer:** "Main pushes the **Update status** with `installing` set,
> so the row reads _Installing and restarting…_ too. Then the **Ordered
> shutdown**, then the **Installer**, then a relaunch."
> **Dev:** "And a tag I push tonight reaches them tomorrow?"
> **Maintainer:** "Only once I publish it. A tag makes a **Draft release**;
> I run the **Package smoke** on its Installer, and publishing is the release."

> **Dev:** "`electron-builder` rebuilds `better-sqlite3` for us. Why fetch a
> binding by hand?"
> **Maintainer:** "Because it rebuilds it in the repo's `node_modules`, and
> then Vitest is red. The **Installer** carries the **Electron-ABI binding** in
> `resources\native\`, the same file `electron:start` already runs on. Nothing
> is ever rebuilt in place."
> **Dev:** "And the parents have no FFmpeg."
> **Maintainer:** "The **FFmpeg pin** puts one in `resources\ffmpeg\`. It's
> their **Default component**, so the Codec report says _Default_, and an
> uploaded pair still beats it."
> **Dev:** "Someone uninstalls by mistake?"
> **Maintainer:** "The **Packaged layout** goes. `%APPDATA%\FamilyFlix\` stays,
> films and all, and the **Package smoke** proves it with a reinstall in
> Sandbox."

> **Dev:** "Settings is a mile long. Do we fold the **Codec report** into an
> accordion?"
> **Maintainer:** "No. Open it and the page is just as long again. The
> Playback card gets a **Codecs row**, with the **Codec summary** as its line,
> and it opens the **Codecs page**."
> **Dev:** "And on the page, the rows first, like the prototype?"
> **Maintainer:** "The component first. The **Component row** and the drop
> zone are the only things there that change anything, so they go on top.
> The **Formats group** follows, with the summary over the rows it counts."

> **Dev:** "Margins on the ultrawide. Do we pad every screen by, say, 20%?"
> **Maintainer:** "No, that squeezes the laptop too. **Ultrawide margins**
> caps the screen at the **Content measure** and centres it, so on anything
> narrower than 1920px it does nothing."
> **Dev:** "And the player? It's a screen too."
> **Maintainer:** "The player stays outside the **Content frame**. A 2.39:1
> film on that monitor is the whole point of the monitor. The toggle lives in
> the new **Display group**, not under Playback."

> **Dev:** "Rogue One has no poster. Do we ship a FamilyFlix placeholder
> image for it?"
> **Maintainer:** "Not an image. The **Default poster** is its own
> **Gradient fallback** with the **Wordmark** in the middle and its title at
> the bottom. Eight hand-added films in a row still look like eight films."
> **Dev:** "And Solo in Continue Watching?"
> **Maintainer:** "The **Continue card** shows Solo's **Poster** now, the one
> Mum sees in the rows. An episode shows its series' **Poster**. The
> **Backdrop** stays on the detail page."

> **Dev:** "Adding a series: a second screen beside the **Movie form**?"
> **Maintainer:** "Same screen. The **Kind tabs** in its header switch the
> **Form kind**, the same **Pill tabs** the **Library tabs** use."
> **Dev:** "I pick a whole season folder's files. Do I type twelve numbers?"
> **Maintainer:** "No. Each video becomes an **Episode file row** with its
> numbers off the **Episode tag**, and the empty title gets the **Title
> guess**. You fix what's wrong and press Add."
> **Dev:** "And Save needs a poster?"
> **Maintainer:** "It never did. The **Save gate** is a video, for either
> kind. The poster is optional and the **Default poster** covers it."

> **Dev:** "The maintainer adds `E:\Movies` and `F:\Series` on the
> **Library folders page**. Do we play them from there now?"
> **Maintainer:** "No. A **Library folder** is a source. A **Folder scan**
> copies each new title into the **Managed media directory**, names it off its
> **Source folder**, and records which Library folder it came from."
> **Dev:** "And the second scan, after a **Sync** changed the year?"
> **Maintainer:** "It's **Already in library** — its Source folder is on
> record, so the title text doesn't matter. Only the new season gets added."
> **Dev:** "If `F:` is unplugged?"
> **Maintainer:** "It's **Unreachable**: still listed, skipped with a warning.
> Removing it from the list wouldn't delete a single title either."

> **Dev:** "The maintainer left a library **Sync** in review and then pressed
> _Fetch from TMDB_ on one film. Which review do they see?"
> **Maintainer:** "Neither. It's a **Single-title Sync**, and that run isn't
> theirs, so they see the film's setup. The library run is a **Waiting run**,
> and one line says Start lets it go."
> **Dev:** "And if the library Sync is still running?"
> **Maintainer:** "Then Start is refused and the notice says _A sync is
> already running._ A running Sync is never let go."

> **Dev:** "The family scrolls down a movie page to the credits. Does the
> **Backdrop** scroll away?"
> **Maintainer:** "No. The **Detail backdrop** stays put and the content
> scrolls over it, darker under the **Backdrop veil** the lower it goes, until
> it is plain `bg` at the bottom of the screen."
> **Dev:** "And with **Ultrawide margins** on?"
> **Maintainer:** "It is sticky inside the page, not fixed to the window, so
> the **Content frame** clips it like everything else."

> **Dev:** "The maintainer types `Movies for Gran` as the **Export name**. What
> if a folder with that name is already in the **Export destination**?"
> **Maintainer:** "Then the **Export folder** is `Movies for Gran (1)`. The
> name asked for and the folder made can differ. _Export ready_ shows the
> folder."
> **Dev:** "And `Movies/Gran`?"
> **Maintainer:** "That's a **Name refusal**, `bad-character`, drawn under the
> **Folder name field**. We never strip it to `MoviesGran`, because the check
> is what keeps the folder inside the destination."

> **Dev:** "The maintainer presses _Erase everything_ in the **Reset dialog**
> while a **Folder scan** sits in its **Review step**. Refused?"
> **Maintainer:** "No. A run waiting in review is let go. Only a running
> import or a running **Sync** is a `409`, and the sentence lands in the
> dialog."
> **Dev:** "And the twelve genres?"
> **Maintainer:** "They stay. They're the **Genre pool**, not something the
> household made. After the **Factory reset** the app reloads onto a **Fresh
> home** that reads _Your library is empty_, and the family's folders on disk
> are exactly as they were."

> **Dev:** "TMDB had nothing for `Heat 1995 1080p BluRay`. Is the film lost?"
> **Maintainer:** "No, it's already in the library; it just has no art. Its
> `missing` **Decision** has a Title search. I type `Heat`, pick the card, and
> the **Title fix** makes its title _Heat_ too."
> **Dev:** "What if TMDB misses a series?"
> **Maintainer:** "It gets the same row and the same three kinds. That's
> **Title parity**. The **Title reference** tells the server it's a series,
> so it searches TV."
> **Dev:** "And a show whose files are named like `eps1.0_hellofriend.mov`?"
> **Maintainer:** "The show gets one `unplaced` Problem. Its **Series
> Resolve** gives me a row per file. I type `01` `01`, and that's an
> **Episode link**. The **Source file** remembers it, so the next scan sees
> the file as **Already in library**. If I renumber it later in the
> **Series edit job**, that's a **Two-pass renumber**, and the episode keeps
> its watch state."

> **Dev:** "A **Sync** matched _Harbor and Vine_. Does it fetch a **Season
> poster** for every **Season**?"
> **Domain expert:** "For every season on disk except season 0, and only
> under the Poster chip. The **Season plan** asks for one only when none is
> held, exactly like a **Still**. It never replaces one, even under
> _Everything_."
> **Dev:** "And if I renumber season 2's episodes into season 3 in the
> **Series edit job**?"
> **Domain expert:** "The `S02-poster.jpg` stays in the **Series folder** and
> its row stays. It is season 2's poster, whichever files are numbered 2. The
> **Season card** for season 3 draws its own, or the gradient."

> **Dev:** "The maintainer exported the library last month, fixed a director in
> Excel, and imports the sheet again. What happens to _Heat_?"
> **Domain expert:** "It's **Already in library**, so nothing is copied. Its
> empty genres are a **Sheet fill**, written during the run. The director is a
> **Sheet difference**: one `differs` **Problem** in the **Review step**, the
> spreadsheet's side chosen, waiting for _Apply choices_."
> **Dev:** "And a row two folders could be?"
> **Domain expert:** "`ambiguous`, as before, but its **Folder picker** shows
> each **Candidate folder**. One press imports it. That isn't a **Decision**:
> Decisions are the **Sync**'s, Problems are the import's."

> **Dev:** "A Sync said _F'ck That's Delicious_ had no result on TMDB. Last
> month too. Why does it keep missing?"
> **Domain expert:** "It asked once, literally. Now it climbs the **Search
> ladder**: the title with its year, without it, then its **Search query**,
> then the part before a subtitle. It stays **Unmatched** until one rung
> answers, and an Unmatched title has a **Sync gap**, so _Only what's
> missing_ tries it again every time."
> **Dev:** "And the review with a thousand rows?"
> **Domain expert:** "A thousand **Problems**, a few dozen **Review groups**.
> Pick `no-row` in the **Kind filter** and one **Bulk action**, _Import all as
> guessed_, settles them. Season 3 with no art is a **Season choice** in that
> show's own Sync."

> **Dev:** "The family never rated _Heat_, but the Sync stored a **TMDB
> score** of 8.3. What does the card draw?"
> **Maintainer:** "With **TMDB ratings** on, its **Shown rating** is the
> **TMDB rating**, 4 ★ — **TMDB-marked stars**, the same orange with a `TMDB` tag, so
> nobody takes it for ours."
> **Dev:** "And when Dad clicks 4½ on the movie page?"
> **Maintainer:** "That's a **Rating**, the household's, and it wins from then
> on. Click the same half star again and it's cleared — the TMDB stars come
> back as the picker's placeholder. Nothing is ever written over the score or
> from it."
> **Dev:** "Does _Highest rated_ put _Heat_ above an unrated film?"
> **Maintainer:** "Yes — sort and filter read the **Shown rating**, so a card
> showing 4 ★ is in `4+ stars`. The Export still writes the **Rating** alone."

> **Dev:** "TMDB lists _Harbor and Vine_'s season 2 but has no **Still** for
> any of its episodes. What does the season page draw after a **Sync**?"
> **Domain expert:** "Each episode gets a **Frame still**, taken at the **Frame
> point**, a third of the way into its own file. Its **Still source** is
> `frame`, and the **Sync gap** counts it as filled."
> **Dev:** "And when TMDB adds stills next year?"
> **Domain expert:** "The next Sync that reaches the show swaps each frame for
> TMDB's Still and deletes the frame file. A Still Mom picked in the series
> form is `picked`, and no Sync ever touches it."

> **Dev:** "Mom adds _The Matrix_ with only its file picked and the TMDB box
> ticked. Where does she end up?"
> **Domain expert:** "On the **Enrichment flow** for that film, **Started on
> arrival** — the bar running, then the review if TMDB was unsure. _Back to
> the movie_ steps onto its page, with the synopsis and poster in."
> **Dev:** "And if a library Sync was still waiting for review?"
> **Domain expert:** "Then the **Let-go line** is drawn and nothing starts
> until she presses _Fetch details_. Letting a review go is her press, never
> an arrival's."

> **Dev:** "_Amélie_ has French and English **Audio tracks**, and the
> household's **Preferred audio language** is English. What plays?"
> **Domain expert:** "The English one, even though the file marks French as
> its default — the preference comes first. If English is its second track,
> that's a **Remux** with `?a=1`; only the first track can be **Direct
> play**."
> **Dev:** "Dad switches to French in the **Audio picker** at 41 minutes?"
> **Domain expert:** "The film restarts at 41:10 on the French track, same
> **Absolute position**, subtitles and the watch tick none the wiser. That's
> an **Audio choice** — it carries to the next episode of a show, but it's
> gone once he leaves the player, and the setting stays English."

> **Dev:** "Dad wants _Coco_ gone — it's a **Linked video** in `E:\Movies\Coco (2017)`. What does the Delete on the **Manage library page** do?"
> **Domain expert:** "Its rows and its managed folder go; its **Linked files**, the whole folder, stay where they lie, because they're **Originals** (log 52). Each video becomes a **Left-out video**, so a **Scan folders** won't add it again."
> **Dev:** "And if TMDB matched it to the wrong film?"
> **Domain expert:** "That's **Clear details**, not a Delete. The title, the file, the watch history and Dad's **Rating** stay; the match and everything the **Sync** wrote go, so its **Details state** is `none` and the next _Only what's missing_ Sync searches it afresh."

> **Dev:** "I press _＋ Add show folder_ and pick `E:\Shows\Harbor and Vine`. Is that a **Folder scan**?"
> **Domain expert:** "No — it's a **Show folder pick**. The server answers a **Show folder read** by the scan's own rules, and every video lands as a **Found file** row, numbered. Nothing is written until Save."
> **Dev:** "`E:\Shows` is a listed **Library folder**, and **Link** is chosen. What happens on Save?"
> **Domain expert:** "Each video becomes a **Placed video** that's a **Linked video** — nothing copied — and the series records its **Source folder**, so the next **Scan folders** says **Already in library**. Had the folder been on a stick under no Library folder, Link would be drawn disabled and the rows copied in."

> **Dev:** "Mum is on episode 4 and _The Harbor_ has an English and a Spanish **Subtitle**. She presses CC. Does it just turn on?"
> **Domain expert:** "No, with two it's the **Subtitle picker**: _Off_, _English_, _Spanish_. She picks Spanish, and that's her **Subtitle choice** for the sitting."
> **Dev:** "_Play now_ on episode 5. Subtitles off again?"
> **Domain expert:** "On, in Spanish, because the choice was a language. Had she pressed _Off_ or `c`, the choice would be `null` and episode 5 opens off. Either way the **Preferred subtitle language** stays what Settings says, and leaving the player forgets the choice."
> **Dev:** "And episode 6 has two English files?"
> **Domain expert:** "Then the **Subtitle labels** read _English · Track 1_ and _English · Track 2_; we never show a filename."

> **Dev:** "A Sync renamed _Rogue One_ and it has no folder on record. Does **Scan folders** add it twice?"
> **Domain expert:** "No. Its video is already a held **Linked video**, so the **Held video** rule finds it **Already in library** and records the folder for next time."
> **Dev:** "Dad deletes _Coco_ from Manage library. Does its video go to the Recycle Bin?"
> **Domain expert:** "Never. Since log 52 there's no **Recycle choice**: the files are **Originals** and stay, and each becomes a **Left-out video**, so the next scan doesn't bring _Coco_ back."
> **Dev:** "And when he wants it back?"
> **Domain expert:** "_Bring back_ on its **Library folder**'s row, or add it by hand. Meanwhile, a film scanned without a genre still shows: it's in the **Other row**."

> **Dev:** "Our old _Guardians of the Galaxy_ points at a folder that's gone. Does a scan of `D:\Movies` still call the real one **Already in library**?"
> **Domain expert:** "No. Its video is a **Missing video**, and a title key is only a guess, so the scan imports the real one beside it. The dead record is Dad's to delete."
> **Dev:** "And the dead _Star Wars_, copied long ago from `Star Wars/The Last Jedi (2017).mp4`?"
> **Domain expert:** "That's evidence: the found video has the same file name as its missing copy, so by the **Missing video** rule it's **Found again**. It takes the found video, the log says it was updated, and no second _Last Jedi_ is made."
> **Dev:** "Is that _Unreachable_ too, if the drive is unplugged?"
> **Domain expert:** "No. An unreachable video still holds; only a file that's really gone is missing."

> **Dev:** "Mum deletes _Tacoma FD_, a linked show of forty episodes in `D:\Movies\Tacoma FD`. What's left on the drive?"
> **Domain expert:** "All forty episodes and the folder, untouched: they're **Originals**. The show's rows and its managed folder (posters, stills, subtitles FamilyFlix copied) go, and each episode becomes a **Left-out video**."
> **Dev:** "And a copied film, _Solo_?"
> **Domain expert:** "Its **Managed copy** goes with its managed folder, since that copy is FamilyFlix's own. `Star Wars/Solo (2018).mp4` in the **Library folder** stays, left out until _Bring back_."
> **Dev:** "Could Dad add the app's media folder as a Library folder?"
> **Domain expert:** "No, that's the **Media directory refusal**. Otherwise a **Factory reset** emptying the **Managed media directory** would reach the household's originals."

> **Dev:** "Dad presses _Save changes_ and the request answers in 120ms. What does he see?"
> **Domain expert:** "The button locks at once and the page leaves. The **Busy phase** never got past `waiting`, so no **Busy label** was drawn: **Loader timing** shows nothing for quick work."
> **Dev:** "And Mum deleting a long series that takes four seconds?"
> **Domain expert:** "The **Delete dialog** is **Locked** from her press. At 300ms it turns into the **Dialog loader**, _Deleting “Tacoma FD”_; when the delete lands the dialog closes and the snackbar it always pushed appears."
> **Dev:** "Where does the **Start-up splash** come from, if the app is served by the server?"
> **Domain expert:** "From the shell. The window opens on its own static page before the server is up, and the app loads over it when `ready` comes. A browser never sees one."

> **Dev:** "Dad adds `G:\New films` beside `E:\Movies` and its 214 titles. Which button does he press?"
> **Domain expert:** "**Scan new folders**. `G:\New films` is the only **New folder**, so the run logs one `Scanning` line and never reads `E:\Movies`."
> **Dev:** "And a new season he copied into a show in `E:\Movies`?"
> **Domain expert:** "That folder isn't new, so **Scan all folders**: the old _Scan folders_, every listed folder, the held show taking its new episodes."
> **Dev:** "He ticked the TMDB box. Does _Continue to TMDB sync_ go over all 217 titles?"
> **Domain expert:** "No, the setup opens on **Just what was added**: the three films created since the run started. _Everything_ is still a card away."

> **Dev:** "Mum opens FamilyFlix. What does she see first?"
> **Domain expert:** "The **Start-up splash** while the server starts, then, on this **Cold start**, the **Welcome splash**: the Fs drop, the letters rise, the light sweeps, and the **Wordmark handoff** lands _FamilyFlix_ in the header as the **Home layer** fades in."
> **Dev:** "And if her Start tab read is slow?"
> **Domain expert:** "The **Welcome intro** still runs whole, then the **Welcome hold** beats the loader in the mark's place until the header is mounted, and the handoff runs from there."
> **Dev:** "Dad presses a key halfway through. Then the renderer crashes and reloads."
> **Domain expert:** "The key skips straight to the home, and does nothing else. The reload is no **Cold start**: the session was already welcomed."

> **Dev:** "Mum opens FamilyFlix now. Does she still see the tile beating first?"
> **Domain expert:** "No. The **Start-up splash** paints bare `bg`, the **Welcome splash**'s first frame, and the welcome plays straight on. Only a **Slow start**, a server not ready after 2s, fades the tile in."
> **Dev:** "And when the wordmark lands in the header, can she press it?"
> **Domain expert:** "No. The **Wordmark** is brand, never a control, and nothing takes focus at the end. The Movies tab is the way home."

> **Dev:** "I tagged v0.14.0. Which files should the draft hold?"
> **Domain expert:** "Two **Platform builds**: the **Installer** with `latest.yml` and its blockmap, and the **AppImage** with `latest-linux.yml`. If the Linux leg failed, re-run it; the draft isn't published with one."
> **Dev:** "The Deck has the old AppImage in `~/Applications/`. Do I download the new one by hand?"
> **Domain expert:** "Not after the first. **Software update** offers it, and the **Install** overwrites `FamilyFlix-x86_64.AppImage` in place, so the KDE menu entry still works. That's why the name carries no version."
> **Dev:** "Can Dad start it from Steam's Game Mode instead?"
> **Domain expert:** "No. FamilyFlix runs in **Desktop Mode** only; Game Mode isn't smoked or supported, so there is no Steam shortcut to make."
> **Dev:** "Dad moved the AppImage to another folder. Is the menu item broken now?"
> **Domain expert:** "No. The next time he opens it from the new place, it rewrites its **Menu entry** to point there. Until then the old item is hidden, because its `TryExec` names a file that is gone."

> **Dev:** "Dad copies `Heat (1995)` into `E:\Movies` with its video and an `Images/heat-poster.jpg`. What does _Scan new folders_ make of it?"
> **Domain expert:** "A film. It's a **Title folder**: named `Title (Year)`, one video loose. The image ending in `poster` is its poster, and its **Folder key** finds its row in the **Library sheet**, if `Meta/` has one."
> **Dev:** "And his old `Drama` folder beside it?"
> **Domain expert:** "One **Layout warning**, _Drama isn't named Title (Year), left out_. It isn't a Problem; the folder is his to move, or the separate tool's."
> **Dev:** "He syncs Heat and TMDB has a backdrop. Where does it go?"
> **Domain expert:** "Into the app, and by the **Layout fill** into `Heat (1995)/Images/backdrop.jpg`, since nothing there ends in `backdrop`. His poster stays: the fill never replaces. Seconds later the **Library sheet writer** rewrites `Meta/familyflix-library.csv` with the new Backdrop cell."
> **Dev:** "Then he does a Factory reset. Is the library gone?"
> **Domain expert:** "From the app, yes. Not from the folder: the reset never rewrites a Library sheet, so one scan reads every row back, details, ratings and hearts included, with no Sync."

> **Dev:** "Mum hearted Tidewater and watched its first episode. Dad does a Factory reset and scans the folder back. What does she find?"
> **Domain expert:** "The same library: that's the **Round trip**. The scan takes every **Sheet column**, so the heart, the Watched on S01E01 and the TMDB id come back, and the series' poster, Season posters and Stills come from its **Title folder**. No second Sync."
> **Dev:** "And between the reset and the scan he adds `E:\Movies` back and hand-adds one film into it?"
> **Domain expert:** "The sheet isn't touched. `E:\Movies` is a **New folder** until a scan reads it, so the **Library sheet writer** leaves the sheet that will rebuild it alone."
> **Dev:** "He renamed `Heat (1995)` to `Heat`. What happens to its row?"
> **Domain expert:** "It's an **Orphaned row**: one Warning line, _Heat (1995) is in the sheet but has no folder, left out_, and the sheet written on close no longer holds it. `Heat` itself is a **Layout warning**, since it isn't named Title (Year)."

> **Dev:** "Mum opens FamilyFlix with the speakers on. What does she hear?"
> **Domain expert:** "The **Welcome tune**. The **Intro cue** plucks an F as each F lands, runs up with the letters and swells with the light; then the **Closing chord** rings as the **Wordmark handoff** glides _FamilyFlix_ home."
> **Dev:** "Her Start tab read is slow and the welcome holds. Does the chord wait?"
> **Domain expert:** "Yes. The **Welcome hold** is silent; the chord comes with the handoff, whenever that is. If she presses a key instead, the tune fades out with the skip and no chord plays."
> **Dev:** "And Dad, with reduced motion on?"
> **Domain expert:** "Only the **Closing chord**, as the fades hand over. The Intro cue marks motion his welcome doesn't draw."

> **Dev:** "Dad wants to see every film at once, not in genre rows. Is that a setting?"
> **Domain expert:** "It's the Movies tab's **Row view**. He picks **All** on the **Row view switch**, the _View_ pill after Sort, and the tab draws one **Library grid** under _All movies_. It's the household's, so Mum finds it that way too, after a relaunch as well."
> **Dev:** "Does the Series tab follow?"
> **Domain expert:** "No, each tab keeps its own. Series stays **All** until someone picks **By genre**; then it draws a **Genre row** per series genre and the **Other series row** last."
> **Dev:** "And _View all_ on the Drama series row?"
> **Domain expert:** "The **Genre page** for series, `/genre/Drama?tab=series`. Switching back to **All** keeps her search and filters; the switch writes no URL."

> **Dev:** "Dad picks `Severance (2022–)` with _＋ Add show folder_. What lands in the title?"
> **Domain expert:** "_Severance_, and 2022 in the Year field. The **Show folder read** answers the folder's **Folder key**, the same reading _Scan all folders_ gives it, so the form never types a title the library wouldn't."
> **Dev:** "And if the folder is `Severance.S01.1080p`?"
> **Domain expert:** "That, verbatim; there is no **Title guess** on a folder's name any more. He edits the field before Save, or renames the folder."
> **Dev:** "He'd typed 2021 first, then picked. Does the pick overwrite it?"
> **Domain expert:** "Never. The **Show folder pick** fills a title or year only when it's empty or still what the earlier pick put there."

> **Dev:** "Mum deleted _Die Hard_ from the Movies drive. What does the next _Scan all folders_ say?"
> **Domain expert:** "The **Missing check** finds its **Missing video** and the review lists it under _Missing_: _Its video, die-hard.mkv, is no longer on disk._ Nothing has left the library yet."
> **Dev:** "And if she only moved it into another folder?"
> **Domain expert:** "Then the run **Found again** it before the check ran, and it isn't listed. The check runs last."
> **Dev:** "She presses _Take out of library_. Is the file recorded as a Left-out video, like a Delete?"
> **Domain expert:** "No. **Take out** leaves nothing out: if she puts the file back, the next scan brings it in. And an empty `Heat/` folder she made is an **Off-layout folder**: listed, skipped, never taken out."

> **Dev:** "The old Export says `Movies\Guardians of the Galaxy` in every `Folder` cell, but the Library folder is now `D:\Movies\Movies`. Does the row still find its folder?"
> **Domain expert:** "Yes. The cell is read as a **Folder path**, `Movies/Guardians of the Galaxy`, and the row is matched by its **Folder key**, the last segment."
> **Dev:** "And its poster? The cell names the Export's own copy."
> **Domain expert:** "Nothing lies there in the **Title folder**, so the cell is joined to the **Sheet root**, the Export folder holding the sheet's `Meta/`, and the poster is found there."
> **Dev:** "Will a new Export still write `Movies/…`?"
> **Domain expert:** "No. A sheet writes each Title folder's own name, so the Export is flat in the **Folder layout** and copied over the Library folder it lands where a scan reads it."

> **Dev:** "Dad picks a poster on a **Decision row** and TMDB is slow. What does he see?"
> **Domain expert:** "The row is a **Busy row** from his press: nothing in it answers a second press. At 300ms it dims and _Saving match…_ beats in place of the dot. That is not a **Silent wait** any more."
> **Dev:** "And if he presses _Skip all_ instead?"
> **Domain expert:** "The button is the **Busy button**, _Skipping…_; every row it covers takes the **Row phase** `waiting`, locked but drawing nothing, so there is one loader for the one wait."
> **Dev:** "Opening _Edit details_ on a big series?"
> **Domain expert:** "The **Form skeleton**, at once: a read is no action, so no **Loader timing**. The form appears whole when the record lands."

> **Dev:** "Mum's DVD rip of _Amelie_ is `720x576`. What does its poster say?"
> **Domain expert:** "Its **Nominal height** is 576, so its **Quality tag** reads _480p_. A `1920x800` film reads _1080p_: the width counts, not just the height."
> **Dev:** "And the films imported before step 52?"
> **Domain expert:** "The **Quality sweep** measures them after the next start, one at a time. A file nothing could probe keeps no tag and is asked again on the start after."
> **Dev:** "A show whose first season is DVD and the rest 1080p?"
> **Domain expert:** "Its **Series quality** is the rung most episodes are on, _1080p_. The **Quality filter** at _1080p+_ keeps it; at _4K_ it goes."

> **Dev:** "Dad picks a poster on a **Decision row** and TMDB is slow. Does the title jump right when the loader comes?"
> **Domain expert:** "No. At 300ms the **Busy overlay** covers the row, _Saving match…_ centred on it; the dot and the title stay where they were under the blur."
> **Dev:** "And _Add_ beside the folder field going to _Adding…_?"
> **Domain expert:** "The **Busy button** was already as wide as _Adding…_, so the field does not shrink. That is no **Layout shift**."
> **Dev:** "Mum confirms a delete?"
> **Domain expert:** "The **Dialog loader** comes up inside the same card, at the size it had; nothing pops in a second time."

> **Dev:** "Mum points at _Die Hard_ and clicks. Does the backdrop come in strips?"
> **Domain expert:** "No. Her pointer landing on the **Poster card** was the **Warm start**: the backdrop was fetched and decoded before the click, so the page opens with it."
> **Dev:** "And the 4K backdrop TMDB gave us last year?"
> **Domain expert:** "The **Art sweep** fitted it to its **Art box** at the next start, on disk, without asking TMDB. The copy in her **Library folder** was never touched."

> **Dev:** "Dad snaps FamilyFlix to half his screen. Where did the gear go?"
> **Domain expert:** "Nowhere. The first line can't hold the **Header end**, so the three pills and Settings move together to a second line, at the right."
> **Dev:** "And how does he get every film in one grid now the _View_ pill is gone?"
> **Domain expert:** "From the Genre pill: its **View rows** are _All Genres_, the rows, and _All movies_, the grid. That's the tab's **Row view**, kept for the household."
> **Dev:** "If he then picks _Comedy_?"
> **Domain expert:** "The genre narrows the grid he chose; picking a genre never changes the **Row view**. And there's no quality pill to look for: the **Quality filter** is retired, only the **Quality tag** stays."

> **Dev:** "The maintainer resets, scans the movies folder again, and every poster comes back. Is the reset broken?"
> **Domain expert:** "No. The **Library sheet** in `_meta/` stays, and the **Reset dialog** says so under _What stays_. To start clean, delete `_meta/` first; it's the top folder now."
> **Dev:** "Their folder still has the old `Meta/`."
> **Domain expert:** "That's an **Old Meta folder**. The scan reads it, and at the end the writer makes the **Meta move**, renaming it whole. If Excel holds the sheet open, it writes in `Meta/` this once and moves it next time."
> **Dev:** "And how would a new maintainer know any of this?"
> **Domain expert:** "The **Sheet note** in _What the scanner accepts_, on Import setup and on the Library folders page."

> **Dev:** "The maintainer added Death Note by the **Show folder pick**, no art, and synced it. Where do the posters go? Its videos are linked."
> **Domain expert:** "Into a **Media folder** the Sync makes for it, the **Late reserve**, the moment the first poster arrives. The videos stay where they lie."
> **Dev:** "And if they had turned Poster off?"
> **Domain expert:** "Then no image arrives and no folder is made."
> **Dev:** "Mum presses a season's poster while the Wi-Fi drops."
> **Domain expert:** "The card draws the **Poster refusal**, _That poster wasn’t saved. Try again._, and no poster reads pressed. Her next press clears it."

> **Dev:** "The maintainer picks `The Show (2019)\` with ＋ Add show folder. What fills?"
> **Domain expert:** "Every episode row, and its **Folder art**: the Poster, the Backdrop, each Season poster and each Still the folder holds, as **Found files**."
> **Dev:** "And they had already chosen a poster by hand?"
> **Domain expert:** "It stays. Folder art only fills a slot that is empty or still holds the pick's own file."
> **Dev:** "No TMDB key, and the folder has no Stills."
> **Domain expert:** "The save answers at once, and the **Frame fill** takes a **Frame still** for each episode behind it."

> **Dev:** "Dad presses _Remove_ on _Harbor & Vine · S02E04_. Is that the
> episode or the show?"
> **Domain expert:** "The show. It's **Removed from Continue**, or S02E05 would
> just take its place. S02E04 keeps its **Resume position**."
> **Dev:** "And when he watches S02E05 next month?"
> **Domain expert:** "The first **Watch tick** brings the show back, and its card
> is S02E04 again, the earliest part-watched one."

> **Dev:** "Mum has seen the first two seasons elsewhere and is halfway through
> S02E08. What does _Mark everything up to here_ on it change?"
> **Domain expert:** "Every regular episode through S02E08 that isn't **Watched**
> yet. The specials aren't **Up to here**, so they stay as they are."
> **Dev:** "And if she meant S02E07?"
> **Domain expert:** "_Undo_. Each changed episode gets its **Watch state** back,
> S02E08's **Resume position** included."
> **Dev:** "Is a **Watched reset** the same as marking unwatched?"
> **Domain expert:** "No. Unwatched clears the flag and leaves a position alone.
> A reset clears both."

> **Dev:** "Friday's **Playlist** is Heat, Comet Season, then season 1 of Harbor
> & Vine. They stop halfway through Comet Season. What is stored?"
> **Domain expert:** "The **Playlist cursor** is on Comet Season, and the film
> keeps its **Resume position** as it always does. The card says _2 of 10 ·
> Resume Comet Season_."
> **Dev:** "Dad finishes it on Saturday from its own page."
> **Domain expert:** "Then it's **Watched** with no position. The cursor hasn't
> moved, since nobody played the playlist, so it says _Up next Comet Season_.
> _Next_ goes on to S01E01."
> **Dev:** "And if a new episode of season 1 turns up?"
> **Domain expert:** "It's in the **Playlist queue** on the next read. The item is
> the season, not a list of episodes."

> **Dev:** "The drive is back with Heat on it, and Mum hearts Amelie before anyone
> scans. Does her PC rewrite the sheet?"
> **Domain expert:** "No, it's a **Foreign sheet**. Her heart is in her library.
> The scan reads Heat's row first, then writes both."
> **Dev:** "And if Windows calls the drive F: this time?"
> **Domain expert:** "She presses _Play_. `F:\Movies` holds the same **Linked
> videos**, so it's a **Moved folder** and the **Relocate** happens by itself."

> **Dev:** "Mum is on S01E01 and wants S02E03. Does choosing it in the **Player
> list** mark the ones between **Watched**?"
> **Domain expert:** "No. It's a **Sideways move**, as _Next_ is. S01E01 keeps
> its **Resume position**, and the ones she jumped over aren't touched."
> **Dev:** "And in Friday's **Playlist**, with the show and its season 1 both in it?"
> **Domain expert:** "Then S01E01 is listed twice, and only the place she is
> at is marked. The **Playlist cursor** goes onto the row she chooses."

> **Dev:** "Dad swaps Heat's file for the right film. Does the page still play the
> old one's clip?"
> **Domain expert:** "No. The **Clip source** changed, so that **Backdrop clip** is
> out of date and the still is drawn until the **Clip sweep** cuts a new one."
> **Dev:** "And a show whose first episode is on a drive that's unplugged?"
> **Domain expert:** "If it was cut before, it plays: the clip is ours. If not, the
> still stays, and the next start asks again."

> **Dev:** "Mum deletes a **Playlist**. The dialog is still fading: can she press
> the card under it?"
> **Domain expert:** "At once. That's an **Exit**, only a picture. The dialog
> closed when she pressed, and focus has already gone back."
> **Dev:** "And if she scrolls to the cast while the **Backdrop clip** plays?"
> **Domain expert:** "It pauses, and goes on when she comes back up. After its
> second end it's a **Settled clip**, and the still stays until her next visit."

> **Dev:** "Dad drops `Heat.mkv` straight into `E:\Movies` and presses _Sync
> library_. Do we make its folder for him?"
> **Domain expert:** "Never. It's a **Loose video**: the review says which folder
> to make, and the next **Library sync** picks it up."
> **Dev:** "He goes back to a film, then shuts the PC. Is the review lost?"
> **Domain expert:** "No, it's the **Last sync**. Tomorrow the **Attention count**
> is still there, and pressing it opens the same list."
> **Dev:** "And a title TMDB didn't know, if he skips it?"
> **Domain expert:** "It stays in the library without details. It isn't new next
> time, so he uses **Fetch details** when he wants to try again."

## Flagged ambiguities

- **"Second genre" is a place, not another genre (new):** it is the genre
  at rank 1 of a title's **Genre order**, not any genre a title holds
  besides the one being browsed. A comedy with some horror holds Horror but
  has no Second genre of Horror. The **Genre filter** on the **Browse home**
  still matches a genre at any place.

- **"Menu entry" is FamilyFlix's file only (new):** the AppImage also embeds
  a `familyflix.desktop`, and AppImageLauncher writes `appimagekit_<hash>-FamilyFlix.desktop`;
  neither is the **Menu entry**, and KWin matches neither to the window. Only
  `FamilyFlix.desktop`, named for the app id, carries the **App mark** to it.
- **"Splash" alone names nothing (new):** the **Start-up splash** is the
  shell's static page while the server starts; the **Welcome splash** is the
  renderer's animation after it. Always say which. "Handoff" alone is the
  prototype folder (`docs/handoff/`); the welcome's last stretch is the
  **Wordmark handoff**.
- **"Subtitle choice" is not the Subtitle track (new):** the choice is a
  language (or `null` for off) held by `PlayerScreen` across episodes; the
  **Subtitle track** is the one row showing in this player. A choice no row
  speaks still means on. Never call the picker's flag `hasSubtitleTracks`:
  "Subtitle track" is the one showing, so the flag is `hasSubtitlePicker`.
- **"Subtitles" in the player means files, not streams (new):** the
  **Subtitle picker** lists **Subtitle** rows only. A subtitle stream inside
  an MKV is not a Subtitle and is not offered (log 50 Q1).
- **"Show folder read" is not a Folder scan (new):** the read answers what one
  picked folder holds and writes nothing; a **Folder scan** is a run over
  every listed **Library folder** that imports. Both number a show by
  `numberShow` (until log 59 by `groupShows`, now retired); never call the
  form's pick a scan.
- **"Title guess" has two readers (updated):** from log 48 to log 64, the
  form's `titleFromFilename` on a picked video and the importer's rule on a
  picked folder's name. Since log 65 only the first: a **Show folder read**
  answers the folder's **Folder key**, never a guess.
- **"Delete" never reaches a Library folder (updated):** from log 47 to log
  51 a **Delete** of a title with a **Linked video** could move its **Linked
  files** to the Recycle Bin. Since log 52 nothing FamilyFlix does takes
  anything out of a **Library folder**: a Delete, a **Factory reset**,
  removing a Library folder and **Clear details** alike. Never say "unlink"
  of a Delete.
- **"Details" vs "metadata" (new):** the handoff's _Clear metadata_ and _No
  metadata_ are **Clear details** and the `none` **Details state**, the _Edit
  details_ / **Full details** family. "Metadata" stays only in the names that
  already ship — _Sync metadata & posters_, `familyflix-metadata.csv`.
- **"Copied", never "Imported" (new):** a **Title row**'s badge is the
  **Import mode**'s word. A title added on the **Movie form** is copied and
  was never imported.

- **"Language" now has three readers (new):** the **Language pool**
  (`LANGUAGE_POOL`, seven names, since log 46 no longer `SUBTITLE_LANGUAGES`)
  is what the two preferences and a **Subtitle row** choose from; an **Audio
  track**'s language is whatever its tag names in English, pool or not. A
  Japanese track is `Japanese`, never the subtitle default `English`. Say
  **Preferred subtitle language** or **Preferred audio language** in full,
  never "the preferred language".
- **"Track index" is among audio streams only (new):** `?a=1` is the second
  _audio_ stream, whatever the container numbers it. Say **Audio track
  index**; never hand ffprobe's `index` to the URL.

- **"Episode row" vs "Episode file row" (new):** the **Episode row** is the
  **Season page**'s card for an **Episode** the library holds; the **Episode
  file row** is the **Movie form**'s row for one it doesn't hold yet. Never
  shorten the second to the first.
- **"Toggle" is three things in speech (new):** the maintainer called the
  **Library tabs** "the toggle switch in the header". In code, `Toggle` is the
  on/off `role="switch"` primitive (_Ultrawide margins_), and the Movies /
  Series control is **Pill tabs**. Say **Toggle** only for the on/off switch;
  a choice between named things is **Pill tabs** (**Library tabs**, **Kind
  tabs**).
- **The Save gate never included the Poster (new):** log 29's brief described
  the movie gate as "path and poster". The code's gate was always title +
  video. What let a film-less row through was the add route, which accepted a
  body with no video. Log 29 closes that at the wire.

- **"Sort" is now two vocabularies (new):** a **Sort order** (`MovieSort`,
  `MOVIE_SORTS`) is what the wire carries and the **Filter dropdown** draws —
  five of them, exactly the prototype's menu. A **List sort** (`ListSort`) is
  what the repository can order by — those five plus `last-watched`. The wider
  one exists so the **Continue Watching row** can have a correct order without a
  URL being able to name an order no control can show, which is the rule
  `parseLibraryQuery` and `parseGenreQuery` were both written to keep. Say which
  one you mean: a **Library query** holds a **Sort order**, a `MovieQuery` holds
  a **List sort**.
- **Home sections narrow together but do not order together (new):** every
  **Home section** is built from the one **Library query**, and that guarantee is
  about its _filters_. The **Continue Watching row** pins `last-watched`; the
  **Favorites row** and the **Genre rows** follow the query's **Sort order**. The
  asymmetry is deliberate — a resume queue's order is part of what the shelf
  means, a favorites shelf has no intrinsic order — but two `listSection` calls
  passing different sorts look like an oversight to anyone who has not read
  `09-continue-watching` Q7.
- **"Import" now names two unrelated things (new):** the **Movie form** copying
  one film's files into its **Movie folder**, and **bulk import** reading a
  spreadsheet and matching rows to folders. Only the second has a **Review
  step**, a progress console, or any business with **TMDB**. Say **add a
  Movie** for the first and **bulk import** for the second; never just
  "import", and never "ingest" for either.
- **Library root vs. Managed media directory (new):** both are folders full of
  movies and only one is ours. The **Library root** is the family's own folder —
  the app never reads it, and after Add Movie ships it is only the place a
  **Picked file** is chosen _from_. The **Managed media directory** is the app's,
  and it is the only place a **Stored path** can resolve to. A sentence about
  "the media folder" is ambiguous between them; name which.
- **The Movie form is the one whole-record write (new):** every other write in
  the app is a **Single-signal write** that echoes one value back. The form's
  save goes through `updateMovie`, which by design applies none of the
  side-effect conventions the mutators do — patching `watched` there will not
  clear a **Resume position**, and patching anything will not stamp **Last
  watched at**. Two writers, one **Movie**, deliberately different rules.
- **Last watched at is not `updated_at` (new):** both are ISO stamps on a
  **Movie** and only one of them means "watched". `updated_at` moves on any edit
  — a **Rating**, a **Favorite**, a metadata fix — so ordering the **Continue
  Watching row** by it would promote **Movies** nobody has played. It is also not
  cleared by `markUnwatched`: un-marking is not un-watching, and the stamp
  records a fact that happened.
- **The Favorites row has no View all, and that strands favorites (new):**
  the prototype (`page.LibraryPage.dc.html:181–219`) gives the shelf no trailing
  action and `docs/handoff/` has no Favorites page, so the 15-cap every **Home
  section** takes has nothing behind it here — a 16th **Favorite** is reachable
  from no route in the app. A **Genre row**'s cap is safe precisely because
  **View all** exists. Recorded as a **prototype amendment**, not built:
  `08-favorites` Q10. Filed as issue 67 and **closed as not-planned on
  2026-08-29**, so this bullet is now the only record of it: a route past the
  15th **Favorite** wants a grill-me and a prototype amendment first, which is
  what a closed issue does not substitute for.
- **"Favorites" is a shelf, not a filter (new):** the **Favorites row** is a
  **Home section**, and there is no favorites **Filter dropdown**, no
  `favoritesOnly` in a **Library query**, and no `/favorites` route. The
  `favoritesOnly` flag exists on the repository's `MovieQuery` only, where
  `getHome` sets it to build that one section — it is not something a URL can
  ask for.
- **What the Favorites row renders is not what its Home section holds
  (updated):** the section keeps every **Movie** the payload sent; the row draws
  the **Favorite** ones. The difference is load-bearing rather than cosmetic — an
  **Optimistic save** reverts by flipping the flag back, so a card spliced out of
  state could never return when a write is refused. **Anything counting a section
  must count what it draws**, through `shelvedFavorites`, not what it holds: the
  **Browse home**'s empty guard read the raw length and rendered a blank page
  (74). Any future section drawing a derived view of its data inherits the rule.
- **`Movie.isFavorite` beside `PosterCardMovie.favorite` (new):** two spellings
  of two different things, both deliberate and both 1:1 with the prototype's own
  `data-props` — the domain record's field and the card view model's field. The
  `view()` mapper is where they cross. This is the **only** pair of spellings
  Favorite is allowed; it is not an abbreviation to finish tidying up.
- **A Movie's length now has two sources, and only one of them is duration
  (new):** `runtimeMinutes` on the **Movie** record is catalogue metadata —
  rounded, nullable, and what the **Resume label** and the **Poster card**'s
  progress bar are built from. `durationSeconds` on the **Playback read** is what
  the file actually is, and it is the only one the **Scrubber** and the **Finish
  threshold** may use. They disagree by up to half a minute on a normal film and
  completely on a **Movie** that arrived without a runtime, which is the case
  that forced the split (`10-video-player` Q19). Do not reach for
  `toRuntimeSeconds` inside the **Player**; do not put `durationSeconds` on a
  card.
- **"Movie" vs "Film":** the maintainer says _film_ conversationally, but **Movie**
  is the single canonical term in code, schema, prototype, and docs. _Film_ is an
  accepted informal synonym; do not introduce a `Film` type or `films` table.
- **"Media folder" / `FAMILYFLIX_MEDIA_PATH`:** historically meant the directory
  films were **copied** into. That model is retired — large media is **referenced
  in place** under the **Library root**, and only **Posters**/**Backdrops** live in
  the **Managed image cache**. Avoid "media folder" for either; name the specific one.
- **"Rating":** means the **household** score only. **TMDB**'s community
  `vote_average` is its _source_ at seed time, not a separate stored concept — there
  is no second "community rating" field.
- **"Edition":** discussed but **deferred to roadmap**. In v1 a **Movie** is one
  video file; do not model **Editions** yet.
- **"Browse grid" vs "Browse home" (updated — now a real collision):** the
  CLAUDE.md feature "Browse grid" names the **Genre row** body specifically, and
  the screen it lives on is the **Browse home** (`LibraryPage`). The **Library
  grid** now exists as an actual flat grid on the **Genre page**, so "grid" is no
  longer merely suggestive of two things — it names two. Prefer **Genre row** for
  the home's rows, **Browse home** for that screen, and **Library grid** only for
  the **Genre page**'s uncapped grid. Never say "browse grid" for either.
- **"Rating" on a card (updated — resolved by Ratings):** an **Unrated** **Movie**
  used to map to `★★★★★ 0.0` on a **Poster card**, identical to a literal 0. The
  star row stays — it is fixed furniture in a fixed-height tile, and removing it
  would make cards in a row uneven — but the **numeric value is omitted** when
  **Unrated**. So **Unrated** reads `★★★★★` and a literal `0` reads `★★★★★ 0.0`.
  `StarRating.rating` and `PosterCardMovie.rating` are `number | null` to carry
  the distinction rather than have each caller re-derive it. **No longer open.**
- **The Unrated Meta segment was retracted (new):** `04-movie-detail` Q10 omitted
  the rating **Meta segment** entirely for an **Unrated** **Movie**, on the
  grounds that empty stars printing `0.0` sound like a verdict — and named this
  feature as the successor that would give **Unrated** "the affordance that acts
  on it". The affordance is here, so the segment comes back: empty stars that are
  visibly a **Rating picker** labelled `Not rated` read as an invitation, and the
  **Movies** most in need of a **Rating** are exactly the ones the old rule left
  with nothing to click. Older commits and `04-movie-detail.md` describe the
  omission; `07-ratings.md` Q5 is the current rule. **Landed under #62 — no
  longer open.**
- **The Rating picker is a prototype amendment (resolved — the project's
  first):** `page.MoviePage.dc.html` rendered `prim.StarRating` display-only, and
  the prototype's only **Rating picker** was inside `feat.MovieForm` — a 🔜
  maintainer screen. The prototype **was amended** so the **Meta line**'s rating
  **Meta segment** is a **Rating picker** at `size=20`, per CLAUDE.md's "amend the
  prototype first, then build to the amended prototype". The reasons are on the
  record in `07-ratings.md` Q2: README files Ratings as parent-facing, `setRating`
  is `setFavorite`'s sibling in one `curation` slice and **Favorite** is settable
  here, and a molecule with no call site is speculative work. The amendment
  (`f8b8f5b`) landed **before** the first line of implementation (`8a14170`), and
  that order — not the outcome — is the precedent: raise it in grill-me, amend the
  prototype, then build to the amended prototype. Never build something different
  and reconcile afterwards, which is how "the prototype is the spec" quietly
  becomes "the prototype is where we started".
- **"Progress" is three things:** the stored **Resume position** (seconds),
  the 0–100 display percent on a card's bar, and the **Resume label** string. Never
  say bare "progress" across the seam — name which one. The stored value is always
  **Resume position**.
- **"Continue Watching" _does_ mean most-recently-watched (resolved):** the row
  used to be ordered `recently-added`, because no sort existed over "when did
  playback last touch this" — so the name described only _which_ **Movies**
  appear (**In-progress**), not their order, and the ambiguity was flagged to be
  revisited with the player. Issue #77 added exactly that sort: **Last watched
  at** is stamped by the watch mutators, `last-watched` is the **List sort** over
  it, and issue #78 pinned the row to it whatever the header's **Sort order**
  says. The name and the order now agree. Nothing writes the stamp through the
  UI until the player ships, and an unstamped library still falls back to
  `recently-added` — which is why the old wording was true when it was written.
- **The Continue card has no artwork:** it is **Gradient fallback**-only by
  the prototype's design — there is no image slot in `mol.ContinueCard`, unlike the
  **Poster card**. A **Movie**'s **Backdrop** would suit the 16:10 tile, but adding
  it is a **prototype amendment**, not an implementation choice.
- **An empty `?sort=` is the default order, on all three endpoints (resolved):**
  `/home` and `/genre/:name` have always read an empty value as "no sort at all"
  and both have a test saying so. `GET /api/movies?sort=` disagreed and answered
  400 — untested, unused by any client, and contradicted by its own comment.
  Corrected under issue #55: all three now read it the same way, through one
  parser. An **unknown** sort is still a 400 everywhere.
- **"Hero" is still not a term:** the **Movie detail page**'s top art area is
  a slot, not a concept — it shows the **Backdrop** when there is one and the
  **Gradient fallback** otherwise. _Hero_ remains an alias to avoid for **Backdrop**;
  don't reintroduce it for the area either.
- **"Description" vs "Synopsis":** `feat.MovieForm` labels the field
  **Description**, but the column, the model, and the **Movie detail page** all say
  `synopsis`. **Synopsis** is canonical; treat the form's label as UI copy only and
  do not introduce a `description` field.
- **Marking Watched destroys the Resume position (resolved by `10-video-player`):**
  `markWatched` zeroes `resume_position_seconds` by documented convention, so the
  **Movie detail page**'s reversible watched toggle loses the position on a round
  trip. `continueOnly` is `watched = 0 AND resume > 0`, less a title **Removed
  from Continue**, so the flag alone already removes the **Movie** from the
  **Continue Watching row**: the zeroing is not load-bearing for the shelf. This
  was flagged for the watch-tracking grill, which has now happened: **the
  zeroing stays** (`10-video-player` Q12). Crossing the
  **Finish threshold** dispatches to the same `markWatched` a hand-tick uses, so a
  film that finishes itself and one ticked by the maintainer leave the shelf by one
  rule rather than two — and a preserved position on a finished film would be a
  number nothing reads and the credits to sit in on the next play. Do not
  re-open it without a grill of its own.
- **"Filter" colloquially swallows sort:** **Sort order** is part of a
  **Library query** but changes _which order_, never _which_ **Movies**. The
  component holding all three dropdowns is `LibraryFilters` for layout reasons
  (they share the header's trailing group), not because sort is a filter. Say
  **Library query** when you mean all four, and never "the filters" for the sort.
- **"Rating" vs "Minimum rating":** a **Rating** belongs to a **Movie**;
  a **Minimum rating** is a floor in a **Library query**. Both are in 0–10 units
  and both are rendered as stars, so name which one. Note the asymmetry: an
  **Unrated** **Movie** shows five empty stars on a **Poster card** but is
  _excluded_ by any **Minimum rating** — it does not behave as a 0. A **Rating
  picker** sets the former and never the latter; the **Minimum rating** has its
  own **Filter dropdown**.
- **The query is the library's, not the home screen's (refactor 05):** the type
  is `LibraryQuery`; it was `HomeQuery` until the search + filter refactor, which
  is why older commits and design logs say the latter. `HomePayload` and
  `HomeRow` keep their home names deliberately — a payload really is one
  screen's, where the query narrows the whole library.
- **One list of Sort orders, and the type is made from it (refactor 05):** the
  five orders are declared once as `MOVIE_SORTS` in `src/types/browse.ts`, and
  `MovieSort` is derived from that tuple. Both build targets import it as a
  value, so a route validator, a URL parser and a **Filter dropdown** cannot come
  to recognise different sets of orders. Adding a sixth means adding it there,
  and the compiler then asks the exhaustive records — `ORDER_BY` and the sort
  **Filter option** rows — for its SQL and its label.
- **"Search" is a feature folder and a field:** `features/search/` owns all
  four controls, not just the text one. The `search` field of a query is the
  **Search text** alone. The URL and the API both say `q` for it; only the domain
  types say `search`.
- **Search matches more than titles:** **Search text** matches title,
  **Synopsis** _or_ **Genre** name, per the prototype. So typing "comedy" returns
  comedies without touching the **Genre filter**, and the two mechanisms can
  overlap.
- **Case-insensitive search is ASCII-only:** SQLite's `LIKE` folds case for
  A–Z and for nothing else, so **Search text** `amélie` finds _Amélie_ while
  `AMÉLIE` does not — the ASCII letters around the accent fold, the `é`/`É` pair
  is compared byte for byte. A **known limit, recorded rather than worked
  around**: every fix (a normalised shadow column, folding at write time, FTS
  with `unicode61`) is schema work this feature had no reason to buy. Worth
  revisiting when a title with an accent is actually in the library.
- **Genre order is one order, count descending (settled #39):** every surface
  that lists **Genres** — the **Browse home**'s **Genre rows** and the Genre
  **Filter dropdown** above them — orders them by movie count descending with an
  alphabetical tiebreak, as the prototype draws them
  (`FamilyFlix.dc.html:328` and `:409`). It is one order because it is one list:
  `listGenres()` is `ORDER BY COUNT(mg.movie_id) DESC, g.name`, and both surfaces
  read it, so the header can never rank the **Genres** differently from the body
  underneath it. The tiebreak is what makes the list learnable — two **Genres**
  holding the same count must not swap places between visits. Resolves the
  alphabetical row order carried since **02**, which was a pre-existing
  browse-grid divergence rather than anything the search work introduced.
- **Edit has no route of its own:** COMPONENT-SPEC lists no `/edit`; the
  prototype reuses the add screen with an `addContext: 'edit'` flag. The **Movie
  detail page** navigates to `/add?movie=<id>` as a **provisional** contract — the
  movie-form grill owns the real one.
- **"Genre" is now three things (new):** the **Genre** entity (a row in `genres`),
  the **Genre filter** (a **Library query** narrowing the **Browse home** to one),
  and the **Genre page** (a route that _is_ one). They behave differently: the
  filter is optional and has an unset state (`All Genres`), the route never does.
  A `?genre=` on `/genre/:name` is meaningless and is ignored. Say which one.
- **Sort carries between screens, search does not (new):** deliberate, and the
  asymmetry is the point — an order is a standing preference, a **Search text** is
  a question just asked. It follows the prototype, which shares `sort` state
  across screens but clears `genreSearch` on entry (`FamilyFlix.dc.html:307`).
  Because our query lives in the URL, "carries" means the **View all** link writes
  it; nothing is shared between routes. See **Carried sort**.
- **The prototype applies a rating filter it does not show (new — deviation):**
  `genrePageMovies()` calls `passRating(m)` (`:320`) while the **Genre header**
  has no rating **Filter dropdown**. We reproduce the surface and drop the
  filter — the same rule `parseLibraryQuery` already records: the URL and the
  screen must agree, so nothing narrows the library behind a control that is not
  there. A **recorded divergence from the prototype's behavior**, not an
  oversight; if a rating floor is ever wanted here, it arrives with a pill and a
  **prototype amendment**.
- **"1 titles" is a prototype copy bug (new):** the **Genre count label** in
  `FamilyFlix.dc.html:490` is `all + ' titles'` unconditionally. The fix is
  singularisation (`1 title`), and per CLAUDE.md it is a **prototype amendment
  made first** — the build then matches the amended prototype rather than
  improving on it in code.
- **Two query parsers, on purpose (new):** `parseLibraryQuery` reads four
  parameters and `parseGenreQuery` reads two. A single parametrised parser would
  make the **Genre page** silently accept a `rating` and a `genre` it cannot show,
  which is exactly the screen-disagrees-with-the-URL failure both were written to
  prevent. They share `isMovieSort`, not their vocabulary.
- **`GET /api/movies` is no longer any screen's endpoint (resolved by the
  export refactor, 141):** the **Genre page** takes `GET /api/genre/:name`
  instead, because it needs the **Genre total** beside the list and one request
  rather than a fan-out. `/api/movies` stayed as the generic browse API the
  exporter might want; nothing claimed it by the time export shipped — the
  exporter reads `storage.listMovies` on the server — and it went in 141, its
  sort coverage already held by `/home?sort=` and `/genre/:name`, and its
  test-suite readers moved to the repository.
- **"Codec pack" is a fiction we are deliberately replacing (new):** the
  prototype's CodecManager drops a `.dll` / `.so` / `.pak` and a format lights
  up (`FamilyFlix.dc.html:287`, appending a canned row). No such file can change
  what plays — Chromium's decoders are compiled into the binary. The one thing
  that genuinely is uploadable and genuinely does change what plays is the
  **Playback component**. Say **Playback component**, never "codec pack" or
  "codec", and record the copy change as a **prototype amendment**
  (`10-video-player` Q5), not as something invented at build time.
- **"Position" is now three things (new):** **Resume position** is what is
  stored, **Absolute position** is where we are in the **Movie**, and **Element
  time** is what `video.currentTime` reports. On **Direct play** all three agree,
  which is exactly why the bug will not show up in the first thing anyone tests.
  On **Remux** and **Transcode**, **Element time** is short by the **Stream
  offset**. Never write `currentTime` in domain code without saying which.
- **"Chrome" is overloaded (new):** CLAUDE.md's layer table calls `layouts/`
  "page chrome", and the **Player** has no `layouts/` involvement at all — its
  **Chrome** is the two fading overlay bars it owns itself. Both usages are
  staying; qualify it as **player Chrome** when the sentence could go either way.
- **"Track" pulls three ways (new):** a **Subtitle** is the file record in the
  database, a **Cue list** is its parsed contents, and a **Subtitle track** is
  whichever one is currently rendering. The HTML `<track>` element is a fourth
  thing and we do not use it at all (`10-video-player` Q6). Prefer the specific
  term; "track" alone should not appear in code.
- **The prototype plays with subtitles on; we ship them off (new — deviation):**
  `playMovie()` sets `subsOn:true` (`FamilyFlix.dc.html:338`) so the
  **Subtitle overlay** is visible in the mockup. `page.SettingsPage` is the
  product decision, and there "Turn on automatically" ships **disabled** with
  auto-on subtitles marked 🧭 roadmap in CLAUDE.md. Reproducing the mockup's
  default would implement a roadmap item by accident. A **recorded divergence
  from the prototype's behavior**, in the same class as the rating filter the
  **Genre page** does not apply.
- **The fullscreen button is drawn but inert (new):** `feat.PlayerControls`
  gives it a `title` and no handler, the same way the prototype's other
  simulated affordances behave. Wiring it is not a redesign — it moves no pixel —
  so it ships wired (`10-video-player` Q15). Contrast the **CC** button, which
  ships as the plain toggle it is drawn as: adding a **Subtitle track** picker
  behind it _would_ be new UI, and so a **prototype amendment**.
- **The player needs three states the prototype never draws (new):** a
  **Transcode** takes a second or two to produce its first bytes, a video file
  can be missing, and a conversion can begin and then produce nothing at all
  (**Failed conversion**). All three render as a **Player notice** reusing the
  big-play circle's exact geometry rather than as a new element, and all three
  are recorded as **prototype amendments to make before building**, per
  CLAUDE.md — the surface is amended first, then translated, never improvised in
  code. The third was found after the first two shipped, and was amended into
  the prototype the same way rather than being drawn straight into the
  component.
- **“Remove” and “Delete” are two verbs, not one (new):** **Remove** is what a
  `RemoveButton` does to a **File slot** or a **Subtitle row** on the **Movie
  form** — a record change, no bytes touched, until a save makes a **Superseded
  file** of it. **Delete** is what the **Delete dialog** does to a whole
  **Movie** — row and **Movie folder** both. `Media.removeFolder` (a rollback,
  before any commit, throws) and `Media.removeMovieFolder` (a **Delete**, after
  the commit, swallows) are named on the same line: “remove” in the filesystem
  domain, “delete” in the library domain. Do not say “remove a movie”.
- **The prototype’s Delete row is a placeholder, not a design (new):** its
  `onClick` is `onToggleEditMenu`. Log 04 read that as “not designed” and
  deferred; log 12 reads it the same way and composes the confirmation from the
  prototype’s own **Modal** pattern and `danger` **Button** — a **prototype
  amendment** made first, in the handoff, before the build translates it. It is
  the same route the **Player notice** took, and the only route CLAUDE.md
  allows for a surface the prototype leaves blank.
- **"Movie folder" was about to mean two folders (new):** the app's own copy
  under the **Managed media directory** has been the **Movie folder** since log
  11, and the family's per-film directory under the **Library root** had no
  name — CLAUDE.md says "one folder per movie" for both. The family's is the
  **Source folder**. Scan code walks **Source folders**; `Media` writes **Movie
  folders**; nothing does both.
- **"Import" now has a third meaning, and a context (updated):** beside the
  form's add and **Bulk import** there is **Import context** — the form opened
  by **Resolve**. Say **Bulk import** for the run, **Import context** for the
  form's mode, and **add a Movie** for the form's ordinary save. The
  `import-backup/` folder and the `bulk-import` initiative are deliberately
  spelled differently so a commit prefix cannot be misread as the folder.
- **"Skip" is one action with two buttons (new):** the **Review step**'s _Skip_
  and the form's _Skip this one_ both **Dismiss** the **Problem** through the
  same `DELETE`. The prototype's labels stay; the code says `dismiss` and never
  `skip`, which the player already uses for ±10 s.
- **"Review step" changed meaning (updated):** it used to be defined as
  confirming matches "before committing"; README and CLAUDE.md said the same.
  Log 13 Q16 sides with the prototype — matches commit during the run, and the
  step reviews **Problems** only. Both documents are amended with the log.
- **"TMDB at bulk import" is retracted everywhere (updated):** logs 01, 02 and
  11 and four rows of this glossary said it. Log 13 Q18 removes TMDB from the
  initiative; the rows above are updated, the older logs stand as the snapshots
  they are. Say **Enrichment** for the idea, and do not say "TMDB" as if it were
  planned.
- **Three file kinds, one form (new):** a **Stored file** travels as its
  **Stored path** (under the managed directory), a **Picked file** as bytes, a
  **Found file** as an absolute path under the **Current run**'s **Library
  root**. The server tells the third from the first by which root the path
  resolves under — a **Found file** that resolves under neither is refused, not
  guessed at.
- **The prototype's `missing-file` kind is retired (new — deviation):**
  `seedProblems` flags "no subtitle file was found" as a **Problem**. A
  subtitle is optional on the form the resolve shares, so that is a **Warning
  line**; the kind that actually blocks is `no-video`. A **prototype
  amendment**, made in `FamilyFlix.dc.html` before the build.
- **One invented line (new — deviation):** the setup step needs to say that a
  typed path would not open, and `prim.TextField` has no error affordance.
  Log 13 Q7 draws one 13px `danger` line under the field — the problem row's
  reason line, recoloured — and records it as a **prototype amendment** rather
  than improvising it in code.
- **"Export to CSV" opens a dialog that also writes Excel (new):** the row's
  label is `page.SettingsPage.dc.html`'s and is kept as drawn; the **Export
  format** is chosen inside the **Export dialog**. Say **Export** for the
  feature and name the format only when it matters.
- **A round trip that changes nothing (new):** README's "bulk-edit externally
  and re-import" reads as though an edited **Export file** amends the library.
  It does not: **Bulk import** skips every **Already in library** row, and only
  the **Movie form** edits a stored **Movie**. What the round trip guarantees is
  that an **Export file** _reads_ — a backup that can rebuild an empty library,
  not an editor for a full one.
- **`bare` is a boolean where a composition would be cleaner (new):** the
  **Bare modal** exists for one face of one dialog. If a third dialog wants a
  third arrangement, `Modal` splits into a header and a body to compose rather
  than growing a second flag — filed then, not now (log 14 Trade-offs).
- **`GET /api/movies` is unclaimed (resolved by the export refactor, 141):**
  export reads `storage.listMovies` on the server, so the endpoint the glossary
  held for "the exporter" had no caller. Removed in 141; the sort coverage its
  route tests carried was found already asserted on `/home?sort=` and
  `/genre/:name` through the same `parseSort`, so nothing moved but the
  tests that read it as an observation seam, which now read the repository.
- **"Codec manager" is a report until upload ships (new):** the prototype's
  file is `feat.CodecManager` and the folder keeps the name, but what
  `15-settings-hub` builds is the **Codec report** — rows read from
  `capabilities(component)`, with nothing on the screen that installs or
  removes. The feature table's "Codec manager" row splits into _view_ (this
  initiative) and _add a playback component_ (the **Playback component
  upload**). Say **Codec report** for the rows, and do not say "codec pack" —
  the glossary retired it with log 10.
- **A row's size and ✕ do not survive the one-pack mechanism (new —
  deviation):** log 10 Q5 said "rows, ext chips, status pills, remove button
  and geometry stay 1:1". Geometry does; the remove button is deferred rather
  than contradicted (`15-settings-hub` Q7), because there is nothing per row
  to remove and no upload yet to invert. The prototype's 32px spacer holds the
  column on every row, and the size cell is a dash on every row until the
  upload initiative decides what a component's size means on one.
- **"added by you" → "from the playback component" (new — deviation):** a
  copy amendment to `FamilyFlix.dc.html`'s `summaryLabel`, log 10
  amendment 1's sibling. "Added by you" is false of the build the installer
  bundles.
- **Not drawn vs. drawn disabled (new):** the hub has one affordance for
  "designed, not shipped" — the **Coming soon pill**, which the prototype
  itself puts on the **Auto-on toggle**. Every other control whose mechanism
  is missing (_Add a codec pack_, _Change…_, _Software update_) is **not
  drawn**, on log 13 Q2's rule, rather than disabled with an invented pill.
  Inventing a second disabled state would be a redesign.
- **"Settings" is a payload and a screen (new):** the **Settings hub** is the
  page; **Settings** is what `GET /api/settings` answers. Say _hub_ for the
  screen and _Setting_ (singular) for one preference; "the settings" alone is
  ambiguous.
- **The Language pool is not a constraint (new):** the dropdown offers seven
  names and the route accepts any non-empty string, exactly as a **Subtitle**'s
  language is "stored as the chosen text". Validating the preference against
  the pool would make a display vocabulary into a rule, and the only writer of
  the value is the dropdown anyway.
- **Two counts of one library (new):** the **Storage report**'s title count
  and **Space used** are read from different places — SQLite and the disk —
  and a **Stranded folder** is precisely the case where they disagree. That is
  a feature of the report, not a bug in it; nothing should "fix" the bytes to
  match the rows.
- **"Format row model" was a sketch, not a name (resolved by the settings-hub
  refactor, 149):** the **Codec report** row said one **Codec row** per
  **Format row model**; the type the build shipped is `CodecRowModel` in
  `codecView`, the name the design log's own sketch gave it. Amended to the
  code's name. Every other Settings-hub row — and the updated
  **Single-signal write**, **Playback component**, **Format support**,
  **Language pool** and **Stranded folder** rows — was read against the code
  for that round and holds.

- **"Codec pack" survives on screen and nowhere else (new):** the zone's
  title _Add a codec pack_ and the Codecs lede's _add a pack_ are the
  prototype's copy and the family's word, kept 1:1 (`16-component-upload`
  Q16). Everything behind the words — the wire, the slot, the row, the hook,
  this glossary — says **Playback component**. Do not "fix" the screen to
  match the code, and do not let the code pick up "pack".
- **"Installed" and "Uploaded" are different claims (new):** **Installed** is
  a codec's **Status pill** — decoded `via-component` — and is true of a
  bundled and an uploaded component alike. **Uploaded** is the **Component
  row**'s pill — the maintainer put this pair here. An Installed codec on a
  Default component is the normal case on the family's machine; say which
  pill you mean.
- **"Default" means "not the maintainer's", not "bundled" (new):** the
  **Default component** is whatever `ffmpegBinary(env)` resolves — the
  installer's build there, `PATH`'s on a dev machine — so the pill is true on
  both and says less than "Bundled" would on one. "Bundled" was rejected
  because it is false on the machine this project is built on.
- **"Upload" in a local app (new):** the **Playback component upload** goes
  from a file dialog to the app's own server on `localhost`, the same hop
  every **Picked file** already makes. Say _upload_ for the gesture and the
  route, never for anything leaving the machine — nothing does.
- **"In use" is a refusal, not a state (new):** the slot has no idea whether a
  film is playing; it learns a pair is locked when the rename fails. There is
  no "playing" flag to consult, no queue, and no retry — the **In-use
  refusal** is the failing syscall, reported.
- **Three rows the build outgrew (resolved by the component-upload refactor,
  157):** the glossary was written by the grill ahead of the build and every
  row of _The Playback component upload_ was read against the code for that
  round. Three lost to it and the code won: **Incoming component** listed
  three install refusals where the build added a fourth, `failed`, for a swap
  stopped by neither the lock nor the pair; **Component slot** wrote
  `createComponentSlot(slotDir, env, verify)` where the third argument is a
  seams object carrying `verify` and `rename`; and **Component binary** said
  "case-insensitively, `.exe` or not" without the rule that actually makes a
  downloaded build work — a `-` and whatever the build called itself. Every
  other row of that section — **Uploaded component**, **Default component**,
  **Verified component**, **Component swap**, **In-use refusal**, **Component
  info**, **Component row**, **Component drop zone**, **Upload state** — and
  the updated **Playback component**, **Codec report**, **Codec row** and
  **Playback component upload** rows hold. **Component row** already said
  `RemoveButton`; the refactor made that true rather than correcting it.

- **"Update" said three ways (new):** a **Release** is what exists on the
  **Release feed**; an **Update offer** is one that has already been
  downloaded onto this machine; an install is what replaces the running app.
  The prototype's copy is careful about this and so is the code — "available
  to install" and "ready to install" both mean the bytes are here. Never write
  "an update is available" for a release nobody has fetched, because with
  auto-download on there is no moment at which that is what the app means.
- **"Available" is not a fourth face (new):** `electron-updater`'s
  `update-available` fires before the download and draws nothing. The
  **Update check**'s `'found'` is the same news, and the row answers it by
  advancing **Last checked** and waiting. The only thing that changes a face
  is the **Update status** (`onStatus`).
- **"Release" is not "published" (new):** a tag makes a **Release**, but
  a **Draft release** is on no machine's **Release feed**. Say _drafted_ for
  what the workflow did and _published_ for what the maintainer did after the
  **Package smoke** passed; only the second reaches the family.
- **The row is not the snackbar's fallback (new):** the **Software update**
  row answers the maintainer who went looking; the **Update offer snackbar**
  finds whoever did not. Neither is a degraded version of the other, and
  suppressing the snackbar outside Settings was rejected for exactly that.
- **"Up to date" is a claim, and an empty Last checked is the hedge (new):**
  the idle face says _You're up to date_ whether or not a check has ever
  answered — it is the absence of the **Last checked** label that says so. A
  fourth "never checked" face was rejected: the prototype already spells this
  with an empty `lastCheckedLabel`.
- **Snackbar, not toast or banner (new):** the prototype's file is
  `mol.Snackbar`, COMPONENT-SPEC calls the context `useSnackbar()`, and
  Horizon's own `UpdateBanner` is the name to avoid here — nothing in
  FamilyFlix is a banner, and a **Snackbar** that persists is still a
  **Snackbar**.
- **"Notice" was about to mean two things (new):** a **Player notice** is the
  message drawn in the big-play circle, and log 17's interface sketch called
  the thing handed to `notify` a `Notice` as well. Resolved in favour of both
  keeping their qualifier: **Player notice** and **Snackbar notice**
  (`SnackbarNotice`), never a bare "notice" for either. The prototype's
  `pushSnack` / "snack" is not adopted — it names no rung and reads as slang
  beside every other term here.
- **A system is not a component with no caller (new):** log 17 Q2 refused a
  Snackbar built alone, and log 18 Q2 builds it alone anyway. The distinction
  is that a _speculative_ component is one nothing has specified, and by then
  the **Update offer snackbar**, its variant, its copy and its persistence were
  all written down. What was missing was Electron, which the **Snackbar stack**
  does not use. Read the other way: the rule still forbids inventing the
  caller — which is why no existing screen gained one.
- **One sentence the code never carried (resolved by the snackbar refactor,
  164):** every row of _The Snackbar system_ was read against the code for
  that round, and one lost to it. **Snackbar stack** said the column is
  always mounted "so a live region precedes its content", and the stack is
  not a live region: the roles are on the cards (log 18 Q9, the prototype's
  own `role="status"`), each of which mounts carrying its content, and the
  provider's own suite asserts the column has none. The stack stays mounted
  for the reason that holds — an empty flex column paints nothing, and a
  conditional mount is a branch with nothing behind it — and the row now says
  so. The reliability gap the sentence was reaching for is recorded in the
  journal as known and not fixed, for an accessibility pass over every live
  region in the app. Two things the build named that the log did not, kept
  and recorded rather than corrected: the glyphs are `InfoCircleIcon`,
  `CheckCircleIcon`, `BangTriangleIcon` and `CrossCircleIcon` — Q10's rule,
  "named for what they draw", followed more faithfully than Q10's own
  `InfoIcon` and `WarningIcon`, the second of which names the notice — and the
  hook's answer is `SnackbarApi` where the log's sketch wrote `Snackbars`,
  because a plural of the molecule's name reads as a list of cards and
  `{ notify, dismiss }` is not one. **Snackbar**, **Snackbar variant**,
  **Snackbar notice** and **Actionable snackbar**, and the three relationship
  lines, hold as written.
- **"Our button component" named the wrong primitive (new):** the maintainer's
  sketch for the **FAB** said it consists of _our button component_, and the
  app has two — `Button`, whose `label` is visible text, and `IconButton`, the
  round icon-only one every `styled(IconButton)` face extends. Log 19 Q5 reads
  the instruction as the second: a 52px accent circle around a glyph is an
  `IconButton` wearing a face, and would fight every rule in `Button`. The
  ladder the maintainer drew holds — `IconButton` → **FAB** → **Back-to-top** —
  only the bottom rung is renamed. Flagged so it can be overruled rather than
  discovered.
- **"Fab" and "FAB" (new):** the prototype file and the component are `Fab`
  (`mol.Fab.dc.html`, `components/Fab/`); the term in prose, in README and
  CLAUDE.md's feature lists, and in this glossary is **FAB**. One thing, two
  casings — code follows the component convention, prose follows the acronym.
- **Two differences between log 19's contract sketch and the code (checked by
  the back-to-top refactor, 169):** every row of _The Back-to-top FAB_ —
  **FAB**, **Back-to-top**, **Scroll threshold** — and the three relationship
  lines were read against the code for that round, and all hold as written;
  nothing is corrected. Two things the code says differently from the log's
  sketch, so the next reader of the sketch knows which is a decision and
  which was a slip. The face's styled export is `Circle` where the sketch
  wrote `Root` — kept: the five other `styled(IconButton)` faces are named
  for what they are (`FavoriteButton`, `Arrow`, `MoreButton`, `CircleToggle`,
  `ChromeIconButton`), and `Root` is what a styles file calls its outermost
  element when it has several. And the build declared `label` ahead of
  `icon` in `FabProps` where Q6 rules the props are the prototype's
  `data-props` in its order — a slip, the likeliest reason being a required
  prop put ahead of the optional ones, and the refactor put `icon`, `label`,
  `size`, `onClick` back. The glossary never named either, so neither row
  changes.
- **"Fallback" means two things (new):** `useGoBack`'s docblock has said
  _fall back to the library_ since log 04, and the **Movie form** says a
  problem that is gone _falls back to the plain add_; log 20 adds a third —
  the per-screen route the hook pushes when there is no history. In prose
  that third one is the **Landing**; `fallback` stays the parameter's name
  in code because it is what the hook has always called it. Say **Landing**
  when talking about where a screen goes, _fallback_ only when reading the
  signature.
- **Three differences between log 20's design sketch and the code (checked by
  the back-navigation refactor, 177):** every row of the Back rule's five —
  **Back rule**, **History step**, **Leaving**, **Landing**, **Fresh home** —
  and the three relationship lines that name them were read against the code
  for that round, and all hold as written; nothing is corrected. The code now
  says them too: `useMovieForm`'s routes are `FRESH_HOME`, `ADD_LANDING` and
  `REVIEW_LANDING`, where the build had inherited `AFTER_ADD`,
  `AFTER_ADD_FALLBACK` and `AFTER_RESOLVE` from before the vocabulary existed,
  and the edit's **Landing** is the shared `moviePath` the player's is. Three
  things the code says differently from the log's sketch, so the next reader
  of the sketch knows which is a decision. The form's mapping is
  `formLanding(movie, problem)` where the sketch wrote
  `landingFor(searchParams)` — kept: it names the concept, reads as the
  form's own, and takes the two parameters the hook already reads. Q11 put
  the three reproduced journeys "in the screens' own suites"; the build put
  them in `App.test.tsx` as well — kept, because in each of them the second
  press belongs to a different screen, and only the router composed in `App`
  has both. And `fallback` remains the hook's parameter against **Landing** as
  the concept's name, which the entry above already rules and this round does
  not reopen.
- **"Buttons never lift" against two files that do:** COMPONENT-SPEC §2a's
  table said a **Control** gets _no lift_, yet `prim.Chip` hovers up 1px and
  `prim.IconButton` scales to 1.06. Log 21 Q14 ported the files, and the
  `motion` refactor corrected the table: its first row is **Controls** now,
  its hover column names the two files' own motion, and the sentence under it
  reads "a Control's hover never adds a shadow; a Card never recolours its
  fill". The refactor plan's wording, "never takes a shadow or the accent
  edge", was not used — `Chip` and the **Filter dropdown** hover to the
  accent line. Say **Control** for the colour vocabulary even where its
  **Hover** moves a pixel — what makes a **Card** is elevation, not motion
  alone.
- **"Button" is a component and a class (new):** `Button` is the primitive;
  §2a's _buttons_ are the whole colour vocabulary, `Chip` and the **Filter
  dropdown** among them. In prose the class is **Control**, and _Button_ means
  only `primitives/Button/`.
- **The accent's hover had two values (new):** `tokens.css` shipped
  `#e58e63` where the formula the prototype's app root applies gives
  `#e0926e` (press `#c46a41` against `#bf6b45`, the ring likewise). Log 21
  Q8 made the derivation win and amended `tokens.css`; the **Accent scale** is
  the formula, and a literal that disagrees with it is stale.
- **`resolvedStyle` against "nothing they cannot observe" (new):** log 21
  Q16 said the surfaces' suites would gain nothing they could not observe,
  and ruled out `jest-styled-components`. The build asserted every surface's
  hover, press and ring anyway, and at #184 wrote
  `test-support/resolvedStyle/` — the cascade by hand for a named state. Kept,
  and at the refactor every surface suite reads it: the rejection was aimed at
  a dependency that checks the CSS says what the CSS file says, and the double
  checks which rule _wins_ — whether a **Hover** out-ranks a **Press**, and
  whether an extension's transform survives the primitive's. Nothing else
  could catch the trap the refactor's doubled **Press** closes. `GlobalStyle`'s
  suite is the one exception: its subject is an at-rule on a global, which the
  double deliberately does not read.
- **`ffSpin`, dropped by the prototype and kept by the code (new):** the
  revision behind log 21 removed the keyframe from `tokens.css`;
  `PlayerNotice`'s buffering spinner still turns on it (Q10). A known gap
  between the prototype and the code, for the player's next revision to
  settle — not a keyframe to delete on sight.
- **The FAB's lift eases where log 19 said it snaps (new):** log 19 recorded
  the lift as snapping, "as the prototype's does". Log 21 Q15 put the **FAB**
  on the **Interaction contract** with every other `IconButton`, so the lift
  eases at `durFast` on the primitive's transition. Log 19 is a snapshot of
  the moment before the contract existed.
- **"Trio" against two tables (new):** COMPONENT-SPEC §5aa and CLAUDE.md's
  Series entry say "a `series`, `season`, `episode` trio". Log 22 Q3 built no
  `seasons` table — a **Season** holds nothing but its number. The spec's line
  was a data note for implementers, not a surface; read "trio" as the three
  words, not three tables.
- **Continue Watching on the Series tab was described two ways (new):** the
  prototype's code lists every part-watched **Episode**; §5aa says the row
  "follows `nextEpisodeOf`". Log 22 Q29 draws one **Episode continue card**
  per **Series**, its earliest part-watched **Episode** — the **Next
  episode**'s first arm — which is the same row on the prototype's data.
- **`EpisodeRow`'s own hover against the contract (new):**
  `mol.EpisodeRow.dc.html` lifts 2px, settles to 0 and recolours its fill to
  `surface-2`; §2a lists `EpisodeRow` as a **Card** — 4px, 1px, no fill.
  Log 22 Q38 builds the contract, as log 21 Q2 promised. The file is stale on
  this, not the table.
- **`PosterCardMovie` holds a Series (new):** the **Series tab**'s grid feeds
  `PosterCard` a `PosterCardMovie` built from a **Series**, as the
  prototype's `seriesView` does. The name is now narrower than what it
  carries. The series refactor (201) left it, and `ContinueRow`'s and
  `LibraryGrid`'s `movies` with it, flagged for a round of their own: the
  rename touches the whole movie browse surface.
- **The Back rule's "no third shape" (new):** log 20 wrote that "one rule
  with a third shape is two rules", when it kept the **Fresh homes** as
  pushes. The **Sideways move** is a third shape all the same, named rather
  than hidden: arriving pushes, leaving steps, moving within a screen
  replaces. Two callers at first, _Other seasons_ and the **Up next card**,
  and a third would need the same argument: **Episode skip** made it (log 86
  Q8). A fourth would too.
- **The prototype's _Cancel_ auto-played anyway (new):** the container's timer
  plays the next episode at the end whether or not the **Up next card** was
  cancelled. That is the simulation; log 22 Q45 makes _Cancel_ cancel.
- **_Resolve_ is not on every Problem any more (new):** the **Review step**
  drew _Resolve_ and _Skip_ on every row. **Unplaced** has _Skip_ alone,
  because no form can place an **Episode**. Say **Dismiss** for what its Skip
  does, as for every other kind.
- **No series form, no series in Export (new):** a **Series** is added and
  corrected only by **Bulk import** — there is no **Movie form** for one, no
  delete, and the **Export file** holds films only. Log 22 Q2 and its
  Trade-offs flag both for a prototype amendment; the log is a snapshot and is
  not edited, so the flag lives here and in the journal until the prototype
  draws them.
- **"Series folder" and "Show folder" (new):** a **Show folder** is the
  family's, under the **Library root**; a **Series folder** is the app's,
  under the **Managed media directory** — the **Source folder** / **Movie
  folder** split, one level up. Never say "series folder" for the family's.
- **"Problem" and "Decision" (new):** the import's review and the sync's
  review look alike and are siblings by design, but a **Problem** is a film
  not yet in the library (or wanting a look), settled on the **Movie form**,
  and a **Decision** is a title already in it waiting on TMDB. Never call a
  **Decision** a Problem, and never draw _Resolve_ on one.
- **"Missing" twice (new):** `missing` is an **Enrichment scope** (titles
  without **Full details**) and a **Decision** kind (no **Candidate**). In
  prose say _Only what's missing_ for the first and "no result" for the second.
- **The Library root is written to now (new):** logs 11–14 and 22 say the
  **Library root** is never written. Log 23 narrows that for the two **Write
  targets** only; the older logs are snapshots and are not edited.
- **"…this folder name" (new):** the prototype's missing row read "Nothing on
  TMDB matched this folder name"; a **Sync** searches titles, never folders.
  Log 23 Q27 amended it to "this title", and the prototype carries the
  amendment — `DecisionRow`'s suite reads `FamilyFlix.dc.html` to hold it
  there.
- **An unsettled series has no review face (new):** an `ambiguous` or
  unmatched **Series** is one warning line in the Activity log and no
  **Decision**, because the review's pick and apply write a film and the
  prototype draws no series Decision. It is left for a later **Sync** to try
  again. Giving it a face is a behaviour and a prototype amendment, awaited —
  not a refactor (the enrichment refactor, issue 214).
- **The series page still owes its ⋯ menu (new):** log 22 drew the **Series
  page** with no ⋯ menu, so a series has no _Fetch from TMDB_ where a film
  has one; log 23 Q3 ruled the single-series **Sync** out for the same
  reason. Both wait on a prototype amendment to the series page.
- **"Shell" now names two things (new):** CLAUDE.md's **Settings shell**
  (the hub's groups on one page) and the **Desktop shell** (`electron/`).
  Neither is **Chrome**, which is a layout's or the player's. Always qualify:
  say **Desktop shell** for Electron, never bare "shell". Bare "shell" survives
  only in fixed names: `electron-shell`, `src/types/shell.ts`,
  `server/src/shell/`.
- **"App icon" was ambiguous with the favicon and the wordmark (new):** the
  **Wordmark** is drawn inside the app; the **App mark** is what the OS draws
  (window, taskbar, `.exe`) and what a browser tab in dev shows. They are one
  brand at two sizes. Never put the **App mark** on a screen the prototype
  draws the **Wordmark** on.
- **"The only network FamilyFlix makes" is stale in two entries (new):** the
  **Release feed** entry predates **Enrichment**, which goes online too. And
  the **Loopback guard** is not network access: the **Server process** is on
  `127.0.0.1` and reachable from nowhere else. "Offline" means FamilyFlix
  needs no internet, not that it has no socket.
- **Dev has two meanings now (new):** `npm run dev` (a browser over Vite and
  a standalone server) and an **Unpackaged run** (`electron:dev`, the
  **Desktop shell** over Vite). They open the same repo library but different
  origins, so a volume set in one is not set in the other.
- **"Package" means three things (new):** an npm package (a dependency), the
  verb `electron:package`, and the **Installer** file. Call the file the
  **Installer** and the installed tree the **Packaged layout**. "Packaged"
  stays only in `app.isPackaged` and in the **Installed app**'s shape.
- **"Bundled" stays an alias to avoid for the Default component (new):** the
  installer does bundle FFmpeg, but the **Default component** entry already
  refuses "bundled" for it, and **bundle** in this codebase means esbuild's
  `main.js` / `server.js`. Say "the **FFmpeg pin**'s build" or "the
  **Default component**".
- **Log 24 Q19 is superseded on one point (new):** its _"the installed app
  needs none of it, because packaging rebuilds for Electron"_ is no longer
  true. Log 25 Q10 ships the **Electron-ABI binding** to every **Shell mode**
  and turns `npmRebuild` off.
- **"Codecs" now names three things (new):** the **Codecs row** on the
  Settings hub, the **Codecs page** it opens, and the decoders the **Codec
  report** lists. Say **Codecs row** or **Codecs page** for the UI, and
  **Format** or **Codec row** for one decoder. "Codec overview" is not a term.
- **"Frame" now names one thing (new):** the **Content frame**. **Chrome**
  already lists "frame" as an alias to avoid, and that stands: Chrome is a
  layout's furniture _inside_ the frame, and the frame is the cap _around_
  every layout. Never say bare "frame" for either one. A video frame stays
  "frame" only in the player's own context (a **Still**, a keyframe).
  Since log 44 a picture taken from an episode's video is a **Frame still**,
  always in full, and its place in the file is the **Frame point**.
- **"Margin" is the leftover, not a setting value (new):** **Ultrawide
  margins** has no margin width. The margins are whatever the window has
  left over beyond the **Content measure**. Don't call the measure "the
  margin size", and don't describe the feature as padding.
- **"Placeholder" and "fallback" now name two things (new):** the
  **Gradient fallback** is the gradient alone, under every image and on
  every non-poster surface; the **Default poster** is what a **Poster
  surface** draws with no **Poster**. Never say "placeholder poster", and
  don't call a **Default poster** an "empty tile": the empty tile was the
  bug it fixes.
- **"Library root" is retired (new):** say **Library folder** — there are
  several now. Code spelling `root` for one folder's path inside a walk is
  fine; a setting, a summary field or a UI line that implies there is one
  root is not.
- **"Scan" vs "Sync" (new):** a **Folder scan** reads the family's folders
  and copies new titles in; a **Sync** asks **TMDB** to fill in what is
  known about titles already held. The Library folders page's box chains the
  first into the second; neither is the other.
- **"Link" (new):** the brief's word for adding a **Library folder**. It does
  not mean referencing in place — the app still copies (log 30 Q2). Say
  "add a Library folder", never "link media".
- **"Re-attach" is conditional now (new):** opened without a movie, the
  **Enrichment flow** still re-attaches to any **Current enrichment run**.
  Opened for a film, it re-attaches only to that film's **Single-title Sync**.
  Say "let go" for what Start does to a **Waiting run**. Never call it _Stop_
  or a cancel: those are the user dropping their own run.
- **"Scrim" is not the Backdrop veil (new):** `Modal`, the **Continue card**
  and the player each still draw a scrim of their own. On a detail page the
  word is retired: say **Backdrop veil** for the gradient and **Detail
  backdrop** for the whole art layer. **Backdrop** alone is still the image.
- **"Open folder" vs "Browse…" (new):** _Browse…_ is a picker. It asks the
  maintainer for a folder and hands the answer back to the page. **Open
  folder** asks nothing. It shows the **Managed media directory** in Explorer
  and hands nothing back. Never call the Storage card's button "browse", and
  never call a picker "open".
- **"Export name" vs "Export folder" (new):** the **Export name** is what the
  maintainer asks for in the **Folder name field**. The **Export folder** is
  what was made, numbered `… (1)` when the name was taken. Say "the name" for
  the field and "the folder" for what _Export ready_ shows. The summary's
  `defaultName` is the name's default, not a folder.
- **"Reset" names one thing (new):** the **Factory reset**. **Fresh home**
  already refuses "reset" as an alias, and it stays refused: a Fresh home is
  where the reset lands, not the reset. The prototype's `resetForm()` clears
  a form's fields and is not this. Never say "reset" for a **Delete**, a
  cancel, or clearing one setting.
- **Log 32 Q3a and Q3c are refined (new):** log 37 keeps the **Genre pool**
  rather than re-seeding it, and the **Reset dialog** keeps `Modal`'s focus on
  the card and the **Delete dialog**'s button order, rather than focusing
  _Cancel_ first. The intent of each is unchanged.
- **"Edit a series" is the feature; the "Series edit job" is its screen
  (new):** log 32 used one phrase for both. Log 38 folds the feature into
  **Title editing** and names the form's job the **Series edit job**, after
  the **Edit job**. Say "the Series edit job" for `/edit?series=<id>`.
- **"Title" means a film or a series (new):** not the title _string_. Say
  "its title" for the string and "a **Title**" for the thing, the way the
  **Title fix** writes a Title's title.
- **"Unlink" means the Match unlink only (new):** clearing `tmdb_id`. An
  **Episode link** is never "unlinked"; taking an episode out is a removal in
  the **Series edit job**.
- **"Season poster" was an alias to avoid for the Season card (updated):**
  it is now a term of its own. The **Season poster** is the art, and the
  **Season card** is the tile that draws it. Never say "season poster" for
  the card.
- **"Poster" without a qualifier means a Title's Poster (new):** a
  **Season poster** is always named in full. In the Export, _Images_ carries
  both kinds, and only its folder (`seasons/`) tells them apart.
- **"Adjustment" is the brief's word, not a type (new):** log 40's
  maintainer asked for "adjustments, similar to the TMDB sync". In the code
  and the docs every review row is still a **Problem**; the new kind is
  `differs`, and its fields are **Sheet differences**. Say "adjustment" only
  in prose about **Import review** as a whole.
- **"Conflict" stays the Sync's (new):** a **Field conflict** is TMDB against
  the library; a **Sheet difference** is the **Sheet** against it. Same
  shape, different source — never call the import's a conflict, which the
  glossary already refuses for **Problem** and **Already in library**.
- **Log 30 Q19 is retired (new):** a sheet run no longer takes a typed root
  that joins the list. The Library folders page is the one place a folder is
  named.
- **"Link" is the Import mode; an Episode link is the typed numbers (new):**
  log 38's **Episode link** pins an episode's numbers to a file; log 41's
  **Link** plays a video where it lies. Always say **Episode link** in full,
  and never "linked episode" for one whose numbers were typed — say a
  **Linked video** only of where a video plays from.
- **"Where it came from" is not "where it plays from" (new):** a title's
  `library_folder_id` and **Source folder** are its origin, forgotten when
  its folder is removed; `video_folder_id` is where a **Linked video** plays
  from, and keeps its folder listed. Never read one for the other.
- **"Accordion" is the molecule, never the Codecs row (new):** "codec
  accordion" stays an alias to avoid for the **Codecs row**. The
  **Accordion** is `components/Accordion/`; a **Review group** is what the
  Import review draws with it.
- **"Missing" has three readings (new):** the `missing` **Enrichment scope**
  (titles with a **Sync gap**), the `missing` **Decision** (no rung of the
  **Search ladder** answered) and "missing" in prose. A title in the scope
  is not necessarily a `missing` Decision; say **Sync gap** for the first and
  **Unmatched** for a title no Sync has written.
- **"Search query" is not the Title key (new):** both fold a title, for
  different readers — the key for comparing ours with theirs, the query for
  asking TMDB. Never send a Title key to TMDB, never compare Search queries.
- **"Start" is the button; Started on arrival is the flow pressing it (new):**
  `?start=1` is not a second way to start a Sync — it is the flow pressing
  its own Start, under every rule the button has. Say **Started on arrival**,
  never "auto-start", and never of a Sync the form started: the form starts
  none.
- **"TMDB rating" is no longer an alias of the TMDB score (new):** log 23
  listed it as one to avoid. Since log 43 the **TMDB score** is the stored
  `vote_average`, 0–10 to one decimal, and the **TMDB rating** is that score
  read on the **Rating**'s half-star scale. Say **Rating** only of the
  household's column, and **Shown rating** of what the stars draw.
- **"Start tab" is not a Landing (new):** a **Landing** is where a screen's
  leaving goes when there is no history; the **Start tab** is where the
  **Launch entry** is sent, once. Never say "landing tab" or "home tab", and
  never read the Start tab when a link or a Back pushes `/`.
- **"Delete" no longer means the files go (updated):** since log 51 a
  **Delete** takes a title out of FamilyFlix and, for a linked title, keeps
  its files; since log 52 it always does, and there is no "delete with its
  files". Never say "hard delete", and never "remove" for a title (that word
  stays the **Movie form**'s, for a **File slot**).
- **"New" folder is not "new" title (new):** a **New folder** is a Library
  folder no run has walked; a new title is one the library did not hold. A
  scanned folder can hold new titles (only **Scan all folders** finds them),
  and **Just what was added** is about titles, never folders. Never call
  **Scan all folders** a "rescan" or a "refresh".
- **"Original" is not "Source file" (new):** an **Original** is any file
  FamilyFlix did not write, never deleted; a **Source file** is the one file
  an episode came from in a Library folder. Every Source file is an Original;
  a poster a **Write target** left is an Original too. Never call a Managed
  copy an original.
- **"Left out" is not "Unplaced" (new):** an **Unplaced** video is one no
  rule could number, waiting in a review; a **Left-out video** is one the
  household chose to take out, skipped in silence but for one line. Never
  call either "ignored".
- **"Missing" is not "Unreachable" (new):** a **Missing video**'s file is
  gone, and its film holds a found video only on evidence; an
  **Unreachable** Library folder is offline, and its films still hold. Never
  call a missing film "broken" or "dead" in code, and never say "relink" for
  **Found again**: in a Copy run nothing is linked.
- **"Other" is a row, never a Genre (new):** the **Other row** collects films
  with no **Genre**; nothing named _Other_ is written to a film, and a genre
  the family names _Other_ is an ordinary **Genre row** with its own page.

- **"Loader" is not "Skeleton" (new):** a **Skeleton** holds the place of
  content a page is reading; a **Logo loader** says an action the user started
  is at work. A page load never draws the mark, and an action never draws a
  Skeleton. "Busy" alone means a **Busy phase** past `idle`; the **Upload
  state**'s `busy` predates it and keeps its own meaning there.
- **"Installer" is Windows' alone (new):** since log 56 a **Release** has two
  **Platform builds**, and only the Windows one is the **Installer**. The
  Linux file is the **AppImage**, which installs nothing. Say **Platform
  build** for either, never "the installers" or "install files", and never
  "Linux installer".
- **"Desktop" names a mode on the Deck (new):** **Desktop Mode** is SteamOS's
  KDE session; "desktop" alone still means the Electron shell (the **Desktop
  shell**) or the Windows desktop shortcut. Say **Desktop Mode** with its
  capitals when the Deck's mode is meant.
- **"Loose" is the top level only (new):** a **Loose video** lies directly in a **Library folder**'s root. Several films' videos side by side one level down are a **Collection folder**, which imports already; the loose tagged videos `groupShows` read as a **Show folder** until log 59 (retired since) are episodes in their show's folder, not Loose videos. Never call a Collection folder "loose files".
- **"Tidy" moves, it never adds or renames (new):** a **Write target** and an **Export** only add; a **Tidy** only moves, names only the folder it makes, and never renames a file. Say **Tidy**, never "organise" or "auto-folder".
- **"Title folder" is the family's, "Movie folder" is the app's (new):** a **Title folder** is `Title (Year)` in a **Library folder**; a **Movie folder** and a **Series folder** are FamilyFlix's own under the **Managed media directory**, whose layout log 58 leaves alone. Never call a Title folder a "movie folder".
- **"Library sheet" is not "Export file" (new):** both are the one sheet under the **Sheet columns**, but the **Library sheet** is FamilyFlix's own, CSV, in a Library folder's `Meta/` and rewritten on every change, while an **Export file** is written once inside a new **Export folder** in the chosen format. Never say "metadata sheet" for either; it is retired.
- **"Folder key" is not "Title key" (new):** the **Title key** (log 13) is a folded title for fuzzy matching; the **Folder key** is a Title folder's exact `Title (Year)` name, which a sheet row is matched by first.
- **"Fill" adds, "rewrite" replaces (updated):** the **Layout fill** creates a file where its slot is empty and, since log 79, replaces only an art file it wrote itself whose **Fill record** shows it unchanged (**Replaced art**); the **Library sheet writer** rewrites only `_meta/familyflix-library.csv`. A file with no Fill record is the household's and is never replaced. Never say "sync to disk" or "write-back" for either.
- **"Path cell" names a file that is there (new):** in an **Export file** a path cell names where the **File plan** put a file; in a **Library sheet** it names what the **Layout read** found. Never call a Library sheet's cell "planned", and never fill it from storage's own paths (log 59).
- **"Export round trip" is not "Round trip" (new):** the **Round trip** is a Library folder's own sheet rebuilding it after a Factory reset; the **Export round trip** is an **Export**, uploaded or copied over, doing the same from outside the Library folder.
- **"Jingle" names nothing (new):** the checklist row's word for the **Welcome tune**. Say **Welcome tune** for the whole, **Intro cue** or **Closing chord** for its parts; never "sound" alone, which the player's audio tracks already answer to.
- **"Folder key" is not "Title (Year)" (new):** since log 64 a **Folder key** is the Title folder's own name, with or without a year, and the title's year lives in the sheet's `Year` cell. Never say a folder "has no key" or "isn't in the layout" for its name, and never call `Season 01` "the right name": it is only FamilyFlix's own spelling where the household has none.
- **"Row view" includes the grid (new):** the step's name covers both values, so **All**, one grid, is a Row view too. Say **Row view** for the choice, **All** or **By genre** for its values; never "grid view" or "layout", which `layouts/` already answers to, nor "mode", which the **Genre page** and the **Import mode** own.
- **"Show folder title" is not a Title guess (new):** since log 65 a picked folder's title is its **Folder key**'s, read as a scan reads it. Say the read's **title** and **year**; keep **Title guess** for `titleFromFilename` on a video's file name.
- **"Take out" is not "Delete" or "Remove" (new):** a **Take out** settles a `missing` Problem from the review and records no **Left-out video**; a **Delete** is the Edit menu's, from a title's page or Manage library, and leaves its videos out; **Remove** takes a **File slot** off the form. Never call the importer's internal `takeOff` (a Problem leaving the list) a Take out.
- **"Off-layout folder" is not a "Left-out video" (new):** a folder the layout turns away is listed every run until fixed on disk; a **Left-out video** is a file the household deleted from the library and FamilyFlix passes in silence. The code's `LeftOutReason` predates the term; say **Off-layout folder** in prose.
- **"Folder key" is not "Folder path" (new):** since log 67 a row's `Folder` cell may name its Title folder under a parent segment; the whole cell is its **Folder path**, the last segment its **Folder key**. A sheet FamilyFlix writes makes the two equal; never call a parent segment part of the key.
- **"Sheet root" is not the "Library folder" (new):** for a Library sheet the two are one folder, but an uploaded Export's **Sheet root** is its **Export folder**, which is never a Library folder and is only read from.
- **"Busy row" is not "Busy label" (new):** a **Busy label** is a
  **Busy button**'s shine on its own _-ing_ text; a **Busy row** draws an
  18px **Logo loader** with a label in the row's status slot. Step 51's
  checklist first said rows take a Busy label; log 69 corrected it. Never
  call a card's loader a Busy label.
- **"Form skeleton" is not a loader (new):** it is a **Skeleton**, a read's
  face, drawn at once; never time it with **Loader timing**, and never draw
  the **Logo loader** in the form for its read.
- **"Video quality" is not "resolution" (new):** the stored fact is a
  rung of the **Quality ladder**, never a pixel size; nothing stores a
  width or a height. Say "frame size" for ffprobe's pixels and "Video
  quality" for the rung.
- **"Quality sweep" is not a backfill (new):** step 52 first planned a
  one-time backfill; log 70 runs the sweep on every start over titles with
  no quality, so a title measured once is never asked again and one never
  measured is asked each time.
- **"Busy overlay" is not "Dialog loader" (new):** both draw a loader
  over a face at its size, but the **Busy overlay** is a row's, 18px on a
  blurred scrim with the row still faintly there; the **Dialog loader** is
  a dialog's, 64px, its idle face hidden. Never call a row's overlay a
  dialog loader, nor the overlay a "dim": the .75 dim is retired.
- **"Art fit" is not "resize" or "thumbnail" (new):** an **Art fit** keeps
  one picture per role at its **Art box**, in place, under its own name;
  nothing stores a second, smaller copy. Say "thumbnail" only for
  `EpisodeRow`'s frame, never for a fitted file.
- **"Cache" means revalidation here (new):** step 54 first planned a cache
  lifetime on `/api/images`; log 72 keeps revalidation by ETag, because a
  stored picture can be rewritten under its own name. Do not call the
  **Warm start** "caching": it decodes ahead, it does not hold bytes past
  the session.
- **"View rows" are not a genre (new):** _All Genres_ and _All movies_ /
  _All series_ sit in the Genre dropdown but choose the **Row view**, a
  household setting, not a `?genre=`. Never call _All movies_ "no genre":
  the titles with no genre are the **Other row**, which is why log 73
  rejected the working title _Show no genre_.
- **"Meta" names two folders for good (new):** since log 74 the **Meta
  folder** is `_meta/`, and `Meta/` is the **Old Meta folder**, read as long
  as an old library or Export may turn up. Say "the Meta folder" for
  `_meta/` only; name `Meta/` as the Old Meta folder. The **Meta line** and
  **Meta segment** on the Movie detail page are unrelated.
- **"Late reserve" is not a second folder (new):** it is how a title gets
  its one **Media folder** when no add or edit reserved it. Never call the
  folder an "art folder": it is the Media folder, and a Delete removes it
  as any other.
- **"Folder art" is not a Picked file (new):** a **Picked file** is bytes
  the maintainer chose by hand; Folder art is a **Found file** a pick's read
  put in a slot. Say "picked by hand" for the one, "Folder art" for the
  other; never "picked art".
- **"Frame fill" is not a Sync (new):** it takes only **Frame stills**,
  reads nothing online and writes no other field. A Sync still takes its own
  Frame stills where TMDB has none.
- **"Card poster" is not a thing (new):** log 77 rejected a card-sized copy
  beside each poster. A card draws the poster itself, kept within its **Art
  box**; say "the poster", and "Lazy poster" only for when a card asks for
  it.
- **"Then pill" is not "Sub genre" (new):** a sub-genre is a kind of a
  genre (slasher, ghost story); a **Then pill** keeps titles filed under the
  page's **Genre** first and the pick next. Never caption or call it a
  sub-genre.
- **"Score" is TMDB's, "Rating" the family's (new):** since log 82 both
  print out of ten, so a `7.0` beside the stars can be either. Say **TMDB
  score** for TMDB's number, **Rating** for the household's, **Points** for
  the scale they share and **Score label** for the printed number; the
  `TMDB` tag, not the number, tells them apart.
- **"Round trip" names three proofs (new):** the **Round trip** (log 59)
  is a library rebuilt from its sheet and folders; the **Export round trip**
  (log 61) the same from an Export; the **Reset round trip** (log 78) the
  whole way from a Sync's review through a Factory reset. Name which one;
  a bare "round trip" means log 59's.
- **"2+" is a band, not a floor (new):** since log 83 the default chip
  `2+` shows 2.0 to 2.9 stars, not "2 and up"; the `+` means "the whole
  star". Say **Rating band** for what a chip asks, and never "minimum" for
  it: the **Minimum rating** is retired.
- **"Fake TMDB" names two doubles (new):** `fakeTmdb` (`server/src/test-support/`)
  is an in-process `TmdbClient` for the server suites; the **Fake TMDB
  server** (`e2e/test-support/`) answers TMDB's wire over HTTP to the real
  client in a launched app. Say which; never a bare "mock TMDB".
- **"Pick" names three things (new):** since log 85 a **Pick** is the
  titles ticked in a **Library tree**; a **Genre pick** (issue 758) opens a
  Genre page; `Pick<T, K>` is TypeScript's utility type, which is why the
  wire shape is `TitlePick`. Say **Pick** only for ticked titles.
- **"Next episode" names two things (new):** the glossary's **Next episode**
  is what _Resume_ plays (`nextEpisodeOf`: part-watched first, specials
  last); the player's _Next episode_ button and the **Up next card** play the
  **Neighbour episode** after this one, watched or not. Say **Neighbour
  episode** in prose for the player's.
- **"Skip" is not "Episode skip" (new):** in the player a bare skip is the
  ±10s move (`onSkip`, `SKIP_SECONDS`), and in an import review **Skip**
  settles a **Problem**. Say **Episode skip** in full.
- **"Remove" now also empties a row (new):** since log 87 a **Continue card**'s
  _Remove_ takes a title out of one row and nothing else. Say **Removed from
  Continue** in full; "remove a movie" still means nothing here, a **Delete**
  takes it out of the library, and **Take out** is the **Missing check**'s.
- **"In-progress" is not "in the row" (new):** until log 87 the two were the
  same set. **In-progress** is a **Status**; the **Continue Watching row** holds
  those not **Removed from Continue**.
- **"Reset" is two things (new):** a **Factory reset** erases the library; a
  **Watched reset** clears a season's or a show's marks and can be undone. Say
  either in full; a bare _Reset_ is only a button's word.
- **"Mark" and "state" (new):** a **Watch mark** is what a press asks for, a
  **Watch state** what is stored. A **Watch tick** is neither: it is the
  player's write.
- **"Start over" doesn't play (new):** it clears an episode's **Resume
  position** and stays on the **Season page**.
- **"Queue" (new):** the **Playlist queue** is what a playlist plays. The
  **Continue Watching row** was called the resume queue in passing; say the row.
- **"Up next" is three things (new):** the **Up next card** in the player, the
  _Up next_ line on a **Playlist page**'s current row, and the words on a
  playlist's **Continue card** when its title has no **Resume position**. None is
  the **Next episode**, which is what _Resume_ plays on a **Series**.
- **"Remove" and "Delete" on a playlist (new):** _Remove_ takes an item out of a
  playlist; _Delete_ deletes the playlist. Neither touches a title or a file.
- **"Relocate" moves no file (new):** the drive or folder has already moved; a
  **Relocate** only follows it. **Tidy** was the one that moved files, and is
  dropped.
- **"Handover" is two things (new):** a **Drive handover** is between two PCs; a
  `docs/handoff/` folder is a prototype's. Never write one for the other.
- **"Player list" is not a "Playlist" (new):** a **Playlist** is what the family
  made, the **Playlist queue** what it plays, and the **Player list** the menu in
  the player that shows it, or a show's episodes. Never shorten it to "list".
- **"Choose", not "pick", in the player (new):** a row of the **Player list**, the
  **Audio picker** or the **Subtitle picker** is chosen (`onChoose`); **Pick** is
  the **Library tree**'s ticked titles.
- **"Backdrop" is the picture (new):** the **Backdrop** is a title's wide image,
  the **Detail backdrop** the layer that draws it, the **Backdrop clip** a video
  file, and **Moving backdrop** the Setting. Never call the clip a backdrop.
- **"Clip" alone (new):** in prose about the app it is a **Backdrop clip**; the
  end-to-end tests' `writePlayableClip` writes a stand-in film, not one of these.
- **"Lift" is history (new):** since log 93 no **Card** lifts; it grows, and a
  **Row card** only deepens its shadow. Older entries that say a card or a row
  lifts read as its **Hover**.
- **"Motion" is one initiative in two logs (new):** log 21 set the **Interaction
  contract**, log 93 its present values. Where they differ, log 93 holds.
- **"Settled" (new):** a **Settled clip** has finished playing; an unsettled
  **Problem** in an import review is another word's use, and never of a clip.
- **"Sync" changed owner (new):** until log 94 a **Sync** was one **Enrichment**
  pass over TMDB. It is now the **Library sync**; TMDB's is **Fetch details**.
  Older entries that say Sync mean TMDB's, and the **Folder scan** entry's advice
  to avoid "sync" is history.
- **"Linked folder" and "Library folder" (new):** one thing. The first is what a
  person reads, the second is the term and the code's name.
- **"Skip" and "Skipped" (new):** a person **Skips** a **Problem**; a run's
  details are **skipped** for want of a key or a connection, in a **Quiet note**.
