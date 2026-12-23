# Playlists: handoff

> **Grilled in [design log 89](../../design-logs/89-playlists.md)
> (2026-12-23).** Where this proposal and the log differ, the log wins. The
> main differences: the cursor names an item and an episode, and the seconds
> are the title's own **Resume position**; leaving in the credits moves it on;
> a series plays its specials last; Back from the player is one step through
> history; the menus are the existing `Menu` and the dialogs the existing
> `Modal`; name, Loop and cursor are `POST { value }` writes, and one `PUT`
> is every Undo; a search narrows the playlists' Continue cards. Phase 1
> carries the prototype as the log amends it.

Initiative `playlists`, proposed step 71. A **Claude Design** handoff, written before the `grill-me`. It is a proposal: everything under _Open questions_ is the grill's to settle, and the rules below are what the prototype does until it rules. The prototype was linted and syntax-checked but not rendered, so expect small visual fixes.

## The problem

The library has no way to line up a night's viewing. A family choosing "two films, then the first season of a show" has to open each title in turn, and there is nothing to come back to the next evening.

## What it is

A **Playlist**: a named, ordered list of movies, whole series and single seasons. Play runs it top to bottom; **Loop** starts it again after the last title. A household can keep many playlists.

- **Playlists tab**: a third pill beside Movies | Series. A card grid; each **Playlist card** is poster-sized with a 2x2 collage of its titles, a PLAYLIST tag (plus a loop mark) and the name and "3 titles · 5 h 10 min". "New playlist" opens a name dialog. An **Edit** pill beside the heading (the Continue Watching row's `mol.RowEditButton`) puts a round Delete button on every card; it asks "Delete “X”?" in a small confirm dialog (`mol.ConfirmDialog`) before deleting. The Playlist page's ⋯ > Delete playlist asks the same. Search filters by name; the Genre/Sort filters are hidden here.
- **Playlist page**: eyebrow PLAYLIST, name, **Play** (or **Resume · 3 of 9**), a ⋯ menu (Rename, Delete playlist), a **Loop** toggle pill, **Add titles**, and the item list. Each row has a position, a 16:9 thumb, title, a sub line, a tag (Movie / Series / Season 2), an "Up next" line on the current item, and a ⋯ menu (Move up, Move down, Remove). Clicking a row opens that title; Back returns to the playlist.
- **Add to playlist**: a round button on the Movie and Series pages and a "Playlists ▾" pill on the Season page. The menu has a checkable row per playlist and "New playlist…". It turns accent-coloured, "In N playlists", when the title is in any.
- **Add titles** on the Playlist page opens a picker, a fixed 680 x 620 dialog so it never jumps between tabs. Tabs: Movies | Series (search, Add/Added toggles that act at once) and **Folders**: the Library tree (step 67) in a new `playlist` mode. Tick titles, or a folder to pick all of its titles, then press **Add N titles**. Titles already in the playlist read "In playlist" and can't be ticked; the tree's own search, kind and genre filters work as in Settings.
- **Continue cards**: a started playlist is the first card on both tabs' Continue rows, with the collage, a PLAYLIST tag, overall progress and "3 of 9 · Resume S01E04". It takes part in Continue edit (key `p:<id>`).
- **Player**: a chip "Name · 3 of 9" in the top bar; Previous/Next and the Up next card follow the playlist; the end of a title moves on. At the last title it stops (snackbar "Finished") or, with Loop, wraps to the first. Leaving the player returns to the Playlist page and keeps the place.
- Undo snackbars on add, remove and delete. Deleting a playlist also asks first (a confirm dialog); the others do not.

## Prototype steps

1. Playlists tab: two playlists. Open "Friday family night", press Resume.
2. Previous/Next in the player, let a title end, then Back: lands on the playlist page.
3. Open a row's title, press Back: returns to the playlist.
4. On a Movie page press the playlist button, tick a playlist, then "New playlist…".
5. Toggle Loop, rename, delete, Undo.

## Files

New: `mol.ConfirmDialog`, `mol.RowEditButton` (unchanged, reused), `page.PlaylistPage`, `feat.PlaylistGrid`, `feat.PlaylistAddModal`, `mol.PlaylistCard`, `mol.PlaylistItemRow`, `mol.PlaylistButton`, `mol.PlaylistNameModal`. Changed: `page.SettingsPage` (Display > Start on gains Playlists), `feat.LibraryTree` (mode `playlist`; new props `library`, `folderList`, `disabledIds`; a title row toggles its tick; folders pick only titles not yet in the playlist), `prim.Icon` (playlist, plus, repeat), `mol.ActionMenu` (checkable items, divider), `mol.ContinueCard` (playlist collage and tag), `page.LibraryPage` (third tab), `page.MoviePage`, `page.SeriesPage`, `page.SeasonPage` (playlist button), `feat.PlayerControls` (chip, skip titles), `FamilyFlix` (router: state, queue, session, models). The rest are unchanged dependencies.

## Rules the prototype follows

- A playlist expands into a **queue** of playables: a movie is one, a series is all its episodes, a season is its episodes.
- A **cursor** (playable key + seconds) says where the playlist is, rather than deriving it from watched flags, so Loop works. Removing the cursor's title clears it.
- Playing saves each title's own position (watched past 95%) as normal.
- Names are unique (case-insensitive) and non-empty; the button never disables, the dialog shows the error.
- Order changes via Move up/down, not drag.

## Where it goes in the code

`page.PlaylistPage` → `src/pages/`, `feat.PlaylistGrid`/`PlaylistAddModal` → `src/features/`, the `mol.*` → `src/components/`. Server proposal: `playlist` and `playlist_item` tables (position, kind, movie_id/series_id/season), `playlist.cursor_key`, `cursor_seconds`, `loop`; `GET/POST /api/playlists`, `PATCH/DELETE /api/playlists/:id`, `PUT /api/playlists/:id/items`, `POST /api/playlists/:id/cursor`.

## Glossary candidates

Playlist, Playlist item, Playlist card, Playlist page, Loop, Cursor.

## COMPONENT-SPEC

`mol.PlaylistCard {playlist{name,meta,loop,collage[]}, onOpen, editing, onRemove}`; `mol.ConfirmDialog {open, heading, body, confirmLabel, onConfirm, onCancel}`; `mol.PlaylistItemRow {item, menuOpen, menuItems, onOpen, onToggleMenu, onCloseMenu}`; `mol.PlaylistButton {variant round|pill, inCount, open, items, onToggle, onClose}`; `mol.PlaylistNameModal {open, mode, value, error, onInput, onConfirm, onCancel}`; `mol.ActionMenu` items gain `checkable`, `checked`, `divider`.

## Open questions

1. Shuffle: not drawn. Wanted?
2. Mixed movie + series playlists: fine, or keep them separate?
3. Continue placement: both tabs (as drawn) or the current item's tab only?
4. A series and one of its seasons in one playlist: duplicates allowed, as drawn?
5. Should a series be expandable into per-episode items?
6. Reorder by menu (drawn) or drag?
7. Who owns the cursor: the playlist (drawn) or each title's Resume position alone?
8. Loop: whole playlist only, or per item too?
9. Does finishing reset the cursor (drawn) and does playing mark titles watched (drawn: past 95%)?
10. Per user or per household?
11. Quick add from poster cards?
12. A season picker inside the Add titles modal (today a season is added from its own page)?
13. Delete: confirm dialog and Undo both (drawn), or the dialog alone? Undo window length.
14. Folders tab: "Add all" is the folder's tick (no confirmation drawn; wanted for large folders?). Are folders added as a one-time snapshot (drawn) or a live link that follows later scans?
15. Paging: the flat Movies/Series lists render every title; at thousands they need paging or lazy loading like the tree's "Show 50 more".
16. Start on: Playlists is offered even when no playlist exists yet (it then opens on the empty state). Fall back to Movies instead?
17. The prototype feeds the tree the 23 demo films and 4 series in three folders (E:\Movies, E:\Series, E:\Kids); in the app it reads the real Library folders and titles.
