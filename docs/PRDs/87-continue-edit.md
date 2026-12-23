> **Initiative:** `continue-edit`
> **Issue:** #813 (the PRD, step 69)
> **Design log:** `docs/design-logs/87-continue-edit.md`
> **Handoff:** `docs/handoff/handoff-continue-edit/README.md`; where it and the log differ, the log wins. Phase 1 carries its prototype into `docs/handoff/` first
> **Build order:** step 69, **Continue edit**. One migration (19), two new routes, no new Setting, no new dependency.

## Problem Statement

A title leaves the **Continue Watching row** only by being finished. My parents start a film, give up on it, and it sits at the top of the home for good. With a few shows going that nobody watches any more, the row stops saying what it is for.

The one way out today is to mark the title watched and then unwatched again. That throws away the **Resume position**, and for a show it throws away which episodes were watched as well.

## Solution

**Continue edit**: an _Edit_ pill right after the _Continue Watching_ heading, on the Movies and the Series tab, in both **Row views**.

- Pressed, it becomes _Done_, a hint says _Remove titles from this row. Your progress is kept._, and every card's play badge becomes a round _Remove_ button.
- _Remove_ takes the title out of the row at once. A snackbar offers _Undo_ for 7 seconds.
- Nothing watched is lost. The title is **Removed from Continue** and nothing else: it stays **In-progress**, keeps its Resume position, and its page still says _Resume_.
- It comes back by itself the next time it is watched.
- On the Series tab a card stands for its show, so removing it removes the show from the row.

## User Stories

### Editing the row

1. As a parent, I want an _Edit_ button beside _Continue Watching_, so that I can see that the row can be changed.
2. As a parent, I want the button to say _Done_ while I edit, so that I know how to get out.
3. As a parent, I want the button to stay the same width in both states, so that nothing jumps when I press it.
4. As a parent, I want a line saying that my progress is kept, so that I dare to press Remove.
5. As a parent, I want to remove several titles in a row before pressing _Done_, so that clearing the row is one visit.
6. As a parent, I want the same button on the Movies and the Series tab, under _By genre_ and under _All_, so that I learn it once.
7. As a parent, I want the button on a row of a single card too, so that the last title can go as well.
8. As a parent, I want editing to end when I change tab, change the Row view or leave Browse, so that I never come back to a row that won't play.
9. As a parent, I want a search or a filter to narrow the row while I edit as it always does, so that I can find the title to remove.
10. As a parent, I want no _Edit_ on the Favorites row or the genre rows, so that the button is only where it does something.

### Removing a title

11. As a parent, I want a _Remove_ button on each card where the play badge was, so that I know what a press will take away.
12. As a parent, I want the title gone at once, with no question asked, so that removing is one press.
13. As a parent, I want a press on the rest of the card to do nothing while I edit, so that I don't start a film by accident.
14. As a parent, I want the row to close up and the next title waiting to come in, so that the row stays as full as it can be.
15. As a parent, I want three quick presses to remove three titles, none of them flashing back, so that I can trust what I see.
16. As a parent, I want the row to disappear when I remove its last title, so that no empty shelf is left.
17. As a parent, I want a title whose removal couldn't be saved to come back in its place, so that the row never claims what isn't so.

### Undo

18. As a parent, I want a message naming the title I removed, with _Undo_, so that a wrong press costs one more press.
19. As a parent, I want _Undo_ to put the title back where it was, not at the front, so that the row reads as before.
20. As a parent, I want _Undo_ on the last title to bring the row back still in edit mode, so that I can go on.
21. As a parent, I want one message per title, each with its own _Undo_, so that I can take back one of three.
22. As a parent, I want the message to go by itself after 7 seconds, so that it doesn't cover the posters.
23. As a parent, I want the message to go when I leave the screen, so that it doesn't follow me into the player.
24. As a parent, I want a title to stay removed when I close the message with ✕, so that closing isn't undoing.

### What stays, and what brings it back

25. As a parent, I want a removed film to still resume where I stopped, so that I can change my mind next month.
26. As a parent, I want a removed show to keep its watched episodes and positions, so that removing costs me nothing.
27. As a parent, I want a removed title to come back to the front of the row once I watch it again, so that I needn't restore it.
28. As a parent, I want opening the player and leaving at once not to bring a title back, so that only watching counts.
29. As a parent, I want its poster still to show its progress elsewhere, so that I can see where I got to.
30. As a parent, I want removing a show's card to take the whole show out, so that its next episode doesn't take its place.
31. As a parent, I want any episode of a removed show to bring it back, so that it doesn't matter where I pick it up.
32. As the maintainer, I want a title the **Library sheet** marks _In progress_ to be removable though it was never played here, so that an import can't fill the row for good.
33. As the maintainer, I want a removal not to move a title in _Recently added_ or rewrite the Library sheet, so that tidying a row changes nothing else.

### Keyboard and accessibility

34. As a parent with a keyboard, I want the focus to go to the next card's _Remove_ after a removal, or to the previous one's when the last card went, so that I can go on without starting over.
35. As a parent with a keyboard, I want holding Enter on _Remove_ to remove one title, so that leaning on a key doesn't empty the row.
36. As a parent with a keyboard, I want Enter and Space to open a card as before when I'm not editing, so that nothing I know changes.
37. As a screen-reader user, I want each button to name its title, _Remove “Comet Season” from Continue Watching_, so that I know which card I am on.
38. As a screen-reader user, I want the pill to say what a press does and whether editing is on, so that I know which mode I'm in.
39. As a screen-reader user, I want the hint and the removal announced, so that I hear what happened.

## Implementation Decisions

### The rule and the schema

- **Migration 19** adds a nullable `continue_removed_at` to `movies` and to `series`. Existing rows hold `NULL`. It is an ISO string from the same clock as **Last watched at**.
- **A title is in the row** when it is In-progress and either has no stamp or has a Last watched at later than its stamp. For a series the latest Last watched at of any of its **Episodes** counts.
- **Nothing clears the stamp on a watch**: the comparison does the work, so the resume write stays as it is. A `null` Last watched at is not later than anything, so a title known only by its **Sheet resume point** stays out until its first **Watch tick**.
- The clause belongs to the row, not to In-progress: Status, progress tracks, _Unwatched first_ and the **Next episode** read as before.

### The server

- **The movie watch slice** gains `setContinueRemoved(id, removed)`, **the series watch slice** `setSeriesContinueRemoved(seriesId, removed)`, which answers whether the library holds the series. Each writes the one column: neither Last watched at nor `updated_at`. In the storage they are not wrapped as a change to the title, so the Library sheet isn't rewritten.
- **The movie query's `inProgressOnly` becomes `continueOnly`**: In-progress and not Removed from Continue. The home's Continue section is its only shipping caller. The series browse's continue query gains the matching clause. Both run before the limit of 15, so the 16th title comes in.
- **`POST /api/movies/:id/continue-removed` and `POST /api/series/:id/continue-removed`** are **Single-signal writes**: body `{ value: boolean }`, answer `{ value }`. `true` stamps now, `false` clears. A body that isn't a boolean is a `400`; an unknown id, or the other kind's, a `404`. A title that isn't In-progress is accepted, and its stamp is inert.
- No payload carries the state, since no screen draws it.

### Primitives, helpers and molecules

- **`PencilIcon` and `CloseIcon`**, from the prototype's paths.
- **`openOnKey`** (new util): Enter and Space open and don't scroll. The **Poster card** moves to it, the **Continue card** starts on it.
- **`RowEditButton`** (new molecule) takes `editing`, `rowName` and `onClick`: a 36px pill, pencil and _Edit_, or _Done_ alone on `accent`, with one `min-width` for both, `aria-pressed`, and a name that says what a press does.
- **`ContinueCard`** gains `editing`, `onRemove` and `removeRef`. Its root becomes the Poster card's, a `div` with the button role, because a button can't hold one. While editing it drops the role, the tab stop, the name and the key handler, and _Remove_ is its only control: an `IconButton` in the play badge's place.
- **A held Enter removes one title.** The log's focus rule puts the next _Remove_ under the same key, and a browser repeats a button's press while Enter is held, so without a guard a held key would empty the row. _Remove_ therefore ignores a repeated keydown.

### The row

- **`RowSection`** gains `beside`, a slot right after the heading. A row without it keeps its markup.
- **`ContinueRow`** owns the edit mode, one boolean, and draws the pill and the hint. It stays mounted while it draws nothing, which is what keeps the mode through an Undo on the last card.
- **`CardCarousel`**'s continue variant gains `editing` and an `onRemove` per item, and owns the focus after a removal.

### The removal

**`useContinueRemoval`** (new hook, the deep module here) takes the row's cards, how a card's id becomes its title's id, the save and the reload; it answers the cards still in the row and `remove(cardId)`. All four bodies use it. Behind that interface:

- **In order:** the card leaves; the save goes out; on its answer the snackbar rises and the body reads again behind the **Skeleton latch**. A refused save puts the card back and raises nothing.
- **It holds the ids of the titles removed in this sitting** and filters every answer by them, so a read from before a second save can't bring its card back. An id leaves that set on a refusal or on a stored Undo. They are title ids, not card ids: a series' card carries an episode's id.
- **Undo** saves `false`, then reads again, so the server decides the place. The log doesn't say what a refused Undo does: the title stays out, because that is what the library holds, and nothing is raised, as for a refused heart.
- **The 7 seconds are the hook's**: it takes its own notice off with the stack's `dismiss`. The **Snackbar stack** gains no `duration`.
- **On unmount** it takes its notices off and stops its timers. A save still on its way is left to finish, and its answer raises no notice and reads nothing.

**`saveContinueRemoved` and `saveSeriesContinueRemoved`** are the two wire calls, over `postValue`, in the library feature's own `api`.

### Prototype (phase 1)

The Row edit button, the Continue card, the card carousel, the Library page, the Icon and the router go into `docs/handoff/`, with two changes the log rules: the router removes a show by its series, and leaving a tab or Browse takes the removal snackbars off. `COMPONENT-SPEC.md` gains the pill and amends the icons, the Continue card, the carousel and the Library page.

### Phases

1. **Prototype.**
2. **Remove a film, By genre.** Migration, movie mutator, `continueOnly` and its route; the icons, `openOnKey`, the pill, the card, the row; the hook with the refusal and the reload. A row given no `onRemove` draws no pill, so the other three bodies are as they were.
3. **Undo and focus.** The snackbar, its 7 seconds, leaving, the next card's _Remove_ and the held key.
4. **Everywhere.** Movies under _All_; the series mutator, clause and route; both Series bodies. `onRemove` becomes required.
5. **The walk.** The end-to-end spec and the documents.

### Documents

The glossary was written in the grill-me. The checklist's step 69 is ticked only after the refactor. The README names no control of the row, so it is untouched.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what a query answers from a real in-memory database, what a route answers over HTTP, what a hook hands back and calls, what a component draws and emits. No test asserts on SQL text or CSS.
- **Migration 19**, in a suite of its own (prior art: the video quality and scanned-at migration suites): the columns exist and existing rows hold `NULL`.
- **The two watch slices**, in their suites: the stamp and its clear; Last watched at, `updated_at` and the Resume position untouched; an unknown series answers `false`.
- **The browse and home suites**, both tabs and both Row views: out when stamped, back after a tick, out with a `null` Last watched at, the 16th coming in, a show back by any episode, the title still In-progress elsewhere. The suites that name `inProgressOnly` move to `continueOnly`.
- **The routes**, in one new suite: both kinds, the echo, `400`, `404`, each kind's id under the other's route.
- **The components**: the pill's two faces and names; the Continue card opening by press and by key, inert while editing, _Remove_ calling only its own handler, a repeated Enter ignored; `RowSection` with and without `beside`; the carousel's focus in the middle, at the end and on an emptied row; `ContinueRow` through edit, empty and back. The Poster card's suite stays green unchanged over `openOnKey`.
- **`useContinueRemoval`** (prior art: the suites of `useOptimisticSave` and `useRowsLoad`): the order of events, a refusal, two removals at once with a stale read between them, Undo, a refused Undo, the 7 seconds, unmount with a notice up and with a save on its way, an episode's card removing its series.
- **Each of the four bodies**: one case that a removal is wired to the right route.
- **End to end**, `continueEdit.spec.ts` (prior art: `episodeSkip`): three films _In progress_ by their sheet; Edit, remove two, Undo one, _Done_; play the other from its page past a Watch tick, go back, and it is at the front of the row.

## Out of Scope

- A list or a count of removed titles: the title is in the library, with its progress drawn.
- A Library sheet column. The **Sheet columns** stay 22, so a Factory reset or an Export imported elsewhere gives a removed title back to the row.
- Editing the Favorites row or a Genre row.
- Removing from the title's own page, a ⋯ on the card, or an ✕ on hover.
- A confirm dialog, one snackbar counting several removals, and Escape to leave the mode.
- A guard against a double click: the row closes up under the pointer, so it can remove two titles, and each has its own _Undo_.

## Further Notes

- **The row is no longer simply what is In-progress.** A poster can show a progress track while its title is missing from the row, and this rule is the only reason.
- **Marking an episode watched by hand** stamps Last watched at, so it can bring a removed show back while another of its episodes is part-watched. Finishing is watching, as the glossary has it.
- **The Undo ends with the screen**, before its 7 seconds, on purpose: a press from elsewhere would change the library and leave a row on screen that doesn't show it. This departs from the prototype.
- **A failed read after a removal** shows the body's retry face, as after a heart. The removal itself is stored.
- **A heart pressed under _All_ while a removal's read is out** can be drawn unfilled until the next read, though it is saved. The same is true of a read a search sets off today; the window is one local request, so it is left alone. _By genre_ already lays a pending heart over every answer.
- **Words.** The button says _Remove_ and the state is **Removed from Continue**, in full. **Take out** deletes a missing title from the library and is never used here.
