# Release checklist: the Package smoke

The **Package smoke** is the proof of a **Draft release**, in two halves, one
per **Platform build**:

- **The Windows half** (steps 1 to 9) proves the **Installer** (design log 25
  Q26): built, then installed, played, hardened-checked and uninstalled on real
  hardware, the maintainer's own Windows machine, with the parents' PC as the
  clean-machine check (dev journal, 2026-10-05: Windows Sandbox painted a blank
  window and was dropped undiagnosed).
- **The Linux half** (step 12) proves the **AppImage** on the Steam Deck in
  Desktop Mode (design log 56).

A release is ticked against this list, top to bottom, every time.

**A failed Windows step blocks the release.** Fix it, rebuild, and run the
smoke again from step 1. **A failed Linux step blocks the Linux half**: fix it
and run step 12 again, or, with the Windows half passed, publish a
**Windows-only release** (step 13). There is never a Linux-only release. A
failure that is not packaging's (one in the player, say) is filed as its own
issue.

Software update (build step 9) extends it with the publish and the update
round-trip, log 17's proof cycle, rather than writing a second list: a release
is the **Draft release** the workflow builds, smoked, then published.

---

## 1. Build

On the dev machine, from the repo root:

```
npm run electron:package
```

- [ ] No console window flashes while it runs.
- [ ] `release/FamilyFlix-Setup-<version>.exe` is written.
- [ ] `release/win-unpacked/resources/ffmpeg/` holds exactly `ffmpeg.exe`,
      `ffprobe.exe`, `LICENSE.txt` and `README.txt`, and no `ffplay.exe`.
- [ ] `FamilyFlix-Setup-<version>.exe` wears the **App mark** in Explorer.

The importer's fixture films are stand-ins of a few bytes, not video, and the
tests' `fixtureVideo` is too small to prove playback. Make the smoke films
instead: a realistic 20 s 720p H.264 High film with AAC as an MP4, its `.mkv`
remux, and an HEVC encode. Steps 5 and 12 play them:

```
electron/.ffmpeg/ffmpeg.exe -f lavfi -i testsrc2=size=1280x720:rate=30:duration=20 -f lavfi -i sine=frequency=440:duration=20 -c:v libx264 -profile:v high -pix_fmt yuv420p -c:a aac -shortest release/smoke.mp4
electron/.ffmpeg/ffmpeg.exe -i release/smoke.mp4 -c copy release/smoke.mkv
electron/.ffmpeg/ffmpeg.exe -i release/smoke.mp4 -c:v libx265 -c:a copy release/smoke-hevc.mkv
```

## 2. Onto the target machine

- [ ] Quit any running FamilyFlix. If a previous install exists, note that
      `%APPDATA%\FamilyFlix\` carries its library into this run.
- [ ] Have the Installer, `release/smoke.mp4`, `release/smoke.mkv`,
      `release/smoke-hevc.mkv`, and the
      importer's fixture to hand: `library.xlsx` and its `root/` folder from
      `server/src/import-backup/createImporter/fixture/`.

## 3. Install

- [ ] Run the Installer. SmartScreen appears once: _More info → Run anyway_.
- [ ] The one-click progress window wears the mark, and asks nothing.
- [ ] The app opens maximized on _Your shelves are empty_, with _Add a folder_.
- [ ] Settings → Storage → _Open folder_ on this fresh install, before any
      import: Explorer opens `%APPDATA%\FamilyFlix\media`, made empty.

## 4. Every surface wears the mark

- [ ] The setup file in Explorer.
- [ ] The desktop shortcut and the Start-menu shortcut.
- [ ] The taskbar button, and Alt+Tab.
- [ ] Pin it to the taskbar: the pin and the running window are one button.
- [ ] _Settings → Apps_: FamilyFlix, publisher **Carlos Rezai**, version
      **0.1.0** (or this release's).
- [ ] Task Manager reads **FamilyFlix**.

## 5. Play

- [ ] Settings → Library: type the fixture's `root\` under _Add a folder_ and
      press Enter: it is synced at once, and both films are added.
- [ ] Settings → Import from spreadsheet over the fixture's `library.xlsx`:
      it runs on the Sync screen and adds neither film again.
- [ ] Put `smoke.mp4`, `smoke.mkv` and `smoke-hevc.mkv` each in a folder of
      its own in a sandbox folder, and add that folder in Settings: the first
      direct-plays, the second remuxes and plays, the third transcodes and
      plays.
- [ ] Settings → Playback → Codecs: the Component row's pill reads
      **Default**.
- [ ] Settings → Storage → _Open folder_: Explorer opens
      `%APPDATA%\FamilyFlix\media`, holding the films' art and no video.
- [ ] Settings → About reads the version.
- [ ] Keep originals: link a sandbox folder holding a copy of `smoke.mp4` in
      a folder of its own, a show folder of two episodes and a second film.
      Delete all three titles: every original is still in the sandbox folder,
      byte for byte, and _Sync library_ does not bring them back. The
      folder's row counts the videos left out; _Bring back_, then _Sync
      library_, does.
- [ ] Sync a folder again: on a linked sandbox folder holding a copy of the
      importer fixture, drop in `Heat/heat.mkv` and `Death Note/Season 1/`
      with two episodes, and press _Sync library_: both arrive with no year.
      Fetch details for Death Note: its poster lands in
      `Death Note/Season 1/Images/` and no `Season 01/` appears. A second
      sync says _Everything is up to date_.
- [ ] Missing videos: on a sandbox Library folder holding a copy of the dev
      library, delete one film's video and one episode's, and make an empty
      `Heat/`. _Sync library_ lists the film and the show under
      _Missing_, and `Heat` under _Off layout_. _Take out of library_ and
      _Take out 1 episode_ settle their rows, and the grid loses the film;
      the original files are untouched.
- [ ] The Media directory refusal: in Settings → Library, type
      `%APPDATA%\FamilyFlix\media` and press _Add folder_: it is refused with
      _That folder is where FamilyFlix keeps its own files. Choose another
      one._, and nothing is added.
- [ ] A replacement video: on a film's _Edit details_, change a field, remove
      the video and pick one from outside every linked folder: _That video
      isn't in a linked folder._ is drawn under it, and nothing is taken.
      _Link a folder in Settings_, then Back: the changed field is still
      there. Pick a video inside a linked folder and save: it plays from
      where it lies, nothing new is under `%APPDATA%\FamilyFlix\media`, and
      _Sync library_ does not add the old video as another film.
- [ ] A show with a running range: put a show in a folder named
      `Smoke Show (2022–)` in a linked folder and press _Sync library_: it
      arrives as _Smoke Show_, _2022_, and its episodes play.
- [ ] Poster pick: with a TMDB key saved, put a show TMDB knows, with no
      art, in a linked folder and press _Sync library_. Its poster,
      backdrop, Season posters and Stills land in one new folder under
      `%APPDATA%\FamilyFlix\media\`, nothing new appears in its Title folder
      beyond what the Layout fill adds, and its episodes still play from
      where they lie. Fetch details for it, and press a season's poster in
      the review: it replaces the held tile, with no snackbar.
- [ ] Whole add: with no TMDB key, put `The Show (2019)`, its art in the
      layout, in a linked folder and press _Sync library_: the series page
      draws its Poster, Backdrop, each Season poster and every Still, and a
      little later every Still-less row draws a Frame still, none of them
      written into the Title folder. Then put `Heat (1995)\Heat.mkv` there
      with a poster, a backdrop and a track, and sync: the film has all
      three.
- [ ] Instant posters: on a machine upgraded from v0.18.0 whose library was
      synced there, start the app once and wait a minute: every `poster.*`
      and `S<nn>-poster.*` under `%APPDATA%\FamilyFlix\media\` is 600 wide
      (its Properties → Details), every backdrop still 1920; a second start
      rewrites none (their modified times hold). Then open the Movies
      overview, open a title, press Back: every card in view draws its
      poster at once, with no gradient flash, at the top and well down the
      all-titles grid.
- [ ] Reset round trip, on the family's library: run one Fetch details of
      every title, picked in Manage library. Every title settled by a pick in its review now has `Images\`
      in its Title folder (Guardians of the Galaxy, Mr. Robot and The Boys
      first among them), and its sheet's Poster cell names it. Heart a film
      and mark one In progress. Factory reset, add the folders
      again in Settings: every title comes back with its art, ratings and
      hearts, the In progress one in Continue watching at its start.
- [ ] Replaced art, on the family's library: Fetch details for one series and choose a
      Season poster again in its review; within a few seconds that season's
      `Images\poster.*` is the one chosen. Edit a film and pick a poster of
      another extension (a `.png` over a `.jpg`): the new name lands in its
      `Images\`, the old one goes, and its sheet's Poster cell follows. Drop
      a poster by hand into another film's `Images\` and choose a new one
      for it: the hand-placed file is left. A Title folder filled before
      this release keeps its old art until repaired (_The replaced-art
      repair_ in the maintainer notes).
- [ ] Second genre, on the family's library: open a Genre with titles
      filed in more than one genre and pick on its _Then_ pill: only the
      titles that begin with that chain stay, and the count line reads
      _N of M_, M still the whole Genre's count. Where a second _Then_ pill is offered,
      pick a third: the grid narrows again. Open a title and press Back:
      both picks hold. Under the Series tab, the pill offers the series'
      own Next genres.
- [ ] Lead genre only, on the family's library: in Settings, Display,
      _First genre only_ is off, between _Show video quality_ and _Start
      on_. Turn it on: no snackbar. On the Movies home a title filed in
      several genres sits in its first genre's row alone, and the Genre
      pill's counts match each _View all_. A Genre page's total equals its
      first _Then_ pill's _Any_. Search for one of a title's later genres:
      it is still found, in its first genre's row. The Series tab follows.
      Restart the app: the switch is still on. Turn it off: every genre is
      back.
- [ ] Precise ratings, on the family's library with **TMDB ratings** on:
      two TMDB-scored films a few tenths apart draw different stars and
      print their scores out of ten, each with its `TMDB` tag. A household
      3½ ★ draws a clean half of the fourth star and prints `7.0`; on its
      movie page the picker reads `7.0 / 10`. Cleared, it fills to TMDB's
      score and reads `{score} / 10 TMDB`; rated again, it holds. _Highest
      rated_ follows the printed numbers. The Series tab follows. Turn TMDB
      ratings off: only the household's ratings are drawn and filtered.
- [ ] Rating bands, on the family's library with **TMDB ratings** on: the
      Rating pill draws its star and _All ratings_; the dropdown lists _All
      ratings_, `5`, `4+` down to `0+`. Pick `3+`: only cards rated 3.0 to
      3.9 stars stay, the pill reads `3+`, and the Series tab keeps it. A
      band with no titles shows the empty message. A saved `?rating=7.5`
      opens on _All ratings_. Turn on _Half-star rating filter_: the
      dropdown lists `5`, `4.5` down to `0`; `3.5` leaves only 3.5 to 3.9
      stars, and cards print percents (`70%` for a household 3½ ★) with
      their `TMDB` tag. A 3½ fills exactly half the fourth star on a card,
      on its movie page and in the picker; the pill's and the Enrichment
      note's stars are drawn like the strips'. Restart the app: the switch
      is still on. Turn it off: whole-star chips and scores out of ten are
      back.
- [ ] Loading states, over the sandbox folder: delete a long linked series
      from Manage library: the dialog locks, shows _Deleting “<title>”_, and
      closes with its snackbar. With Windows animations off (_Settings →
      Accessibility → Visual effects_), press _Sync library_ and go back to
      Settings: the folder's row reads _Checking…_ and its spinner stands
      still.
- [ ] Intro animation: quit and open FamilyFlix: the window opens at once on
      the plain background, with no tile before the welcome. The Fs drop,
      _Flix_ stays plain orange until the light reaches it, and the wordmark
      lands in the header unfocused; pressing it does nothing. Quit and open
      again and press a key mid-way: the library shows at once. A start that
      waits over 2s (a first open after a reboot can) fades the tile and
      _Opening your library_ in. With Windows animations off, open once more:
      the welcome is a plain fade.
- [ ] Welcome tune, in the shell with the sound on: quit and open
      FamilyFlix: a pluck as each F lands, a run up with the letters, a swell
      with the light, a chord as the wordmark glides into the header, ringing
      on under the home. Open again and press a key mid-run: the tune fades
      with the picture and no chord plays. Reload: silence. With Windows
      animations off, open once more: the chord alone, as the fades hand over.
- [ ] Row view, in the shell on the dev library with
      `npm run db:seed-series`: switch Movies to _All_: every film in one
      grid under _All movies_. Switch Series to _By genre_: a row per genre
      and _Other series_ last. _View all_ on a series row opens its series,
      and Back returns to the rows. Heart a series on a row: it lands on the
      shelf. Quit and open: both tabs keep their view.
- [ ] Library sync, over the sandbox: with no folder linked, the home says
      _Your shelves are empty_ and _Add a folder_ opens Settings in the path
      field. Add a folder holding a film TMDB knows, a loose video at its top
      and one TMDB does not know, then leave for the home: a notice says how
      many were added and how many need attention, and _View_ opens the
      review. Quit and open: Settings still counts them, and the review
      still settles them. Start a sync and _Cancel_: what was added is kept.
- [ ] Sync on a slow drive: link a folder on a network share, and play a film
      from this PC while it syncs: the film never stops, the progress moves
      and _Cancel_ answers. Never checked before step 76's release.
- [ ] Sync on the parents' PC, over their whole library: note how long it
      takes, and play a film while it runs. The film never stops. Never
      checked before step 76's release.
- [ ] An older backup, over the sandbox: import the sheet of a real backup
      written by an installed version before step 76, its folders linked:
      every title comes back with its ratings and hearts.
- [ ] The Library sheet, over the sandbox library: rate a film in a Title
      folder there. A few seconds later
      `<sandbox>\_meta\familyflix-library.csv` is rewritten, and its row's
      Rating cell holds the new rating.
- [ ] The Layout fill, over the sandbox library: put a `heat-poster.png` in
      one film's `Images\` and empty another's, then Fetch details for
      both. The empty
      `Images\` now holds a `poster` and a `backdrop`; the first keeps its
      `heat-poster.png` and gains no `poster`.
- [ ] Silent waits, in the shell: remove a linked folder no title plays from:
      its ✕ reads _Removing…_ before the row leaves, if it takes over 300ms.
- [ ] Video quality: the three smoke films' posters each read **720p** at
      the end of their Star row, and the fixture's placeholder films carry no
      tag. The _Quality_ pill on _720p+_ keeps the smoke films and drops the
      placeholders; _1080p+_ shows none of them. Settings → Display → _Show
      video quality_ off: every tag and the pill go. Back on, put a copy of
      `smoke.mp4` in a folder of its own in the sandbox Library folder,
      _Sync library_ and rate it: its row of
      `<sandbox>\_meta\familyflix-library.csv` reads `720p` in the _Quality_
      cell after _Runtime_.
- [ ] Episode skip, on a show of two seasons: open an episode of season 1
      midway, go fullscreen, and pick an audio track and subtitles by hand
      where it has them. Press _Next episode_: the next one plays, still in
      fullscreen, with both picks. _Previous episode_ gives back the place.
      `n` and `p` do the same, and holding `n` moves one episode. The last of
      season 1 goes on to the first of season 2. _Previous episode_ is
      disabled at the show's first episode and _Next episode_ at its last.
      One Back reaches the Season page. Pause an episode in its credits and
      leave: it is ticked watched. A movie draws neither button.
- [ ] Continue edit, with three films and a show part-watched: press _Edit_
      beside _Continue Watching_, then _Remove_ on two films. Each leaves at
      once and the next in the queue comes in. _Undo_ on one within 7
      seconds puts it back in its place; the other notice goes by itself.
      Remove a title and change tab: its notice goes at once. On the Series
      tab, _Remove_ on an episode's card takes out the whole show. _Done_,
      and the cards open again. The removed film's page still says
      _Resume_, and after a minute's play it leads the row. Holding Enter on
      _Remove_ removes one title.
- [ ] Watched edit, with a show of three seasons and specials and a film,
      each part-watched: the part-watched episode's ring is filled as far as
      it was watched. Press it: _Undo_ is offered, and brings the place back.
      A press on an empty ring says nothing. _Mark everything up to here as
      watched_ from an episode of season 3 marks the earlier seasons and
      leaves the specials alone. _Start over_ clears one episode. _Reset
      season_ and _Reset all seasons_ say how many episodes, and _Undo_
      restores them. A second mark takes the first _Undo_ off, and so does
      Back. With a menu open, a press on a row only shuts it. An _Other
      seasons_ card opens that season, and one Back reaches the show. The
      film's check offers _Undo_, and _Resume_ comes back.
- [ ] Playlists, with two films and a show of two seasons: _New playlist…_
      from a film's page, and _Open_ on its notice. Add a season from its own
      page, the other film from _Add titles_, then a folder's titles from
      _Folders_. _Play_, then _Next_ into the season, and leave part-way: the
      page says _Resume_ and how far, and the season's row says which episode.
      Its Continue card is first on Movies and on Series, and plays that
      episode. Remove the card: it is back once the playlist is played again.
      Previous is off at the first title and Next at the last. The last
      title's end says _Finished_ and goes back; with **Loop** on it starts
      over from the first, and neither button is off. _Move up_ a title, then
      _Remove from playlist_ and _Undo_. Rename it to a name in use: the
      dialog says so and stays open. _Delete playlist_ from its page: _Undo_
      on the tab brings it back with its place. Delete it for good: the
      titles and their files are all still there.
- [ ] Drive handover, with a real drive and the installed app on two PCs, the
      second with no internet. This is issue 873's walk, closed as not planned
      and **never walked**. The plan's rule, no release until it passes, still
      stands until the maintainer lifts it. Sync the drive once on each PC
      first, and close FamilyFlix before unplugging it. The drive, its
      details fetched on the first PC, syncs on the second with nothing false in review; the
      time it took goes in the journal. Under another drive letter, _Play_
      plays a film, and Settings shows the new path. Unplugged, the
      drive is said to be out of reach; plugged back in with the app open,
      _Play_ plays. Add a film on the first PC and sync, then heart another
      on the second before syncing the drive there: the new film arrives
      with its details. Back on the first PC, _Sync library_ brings that
      heart in.
- [ ] Player list, on a show of two seasons and a playlist with a film in it:
      open an episode, go fullscreen, and pick an audio track and subtitles by
      hand. _Episodes_ is directly left of _Fullscreen_, and opens on the
      episode playing. Choose one of the other season: it plays in its place,
      still in fullscreen, with both picks, and one Back reaches the Season
      page. In an episode's last 15 seconds the open list is drawn over the
      _Up next_ card, and shutting it shows the card whole. In the playlist
      the button reads _Playlist_, and the chip before the title follows the
      choice. A movie by itself has no button.
- [ ] Moving backdrop, over the family's library: in Settings → Display the
      switch is off at first. Turn it on: `backdrop.clip.mp4` files appear in
      the media folder little by little. A movie's page and a show's open on
      their stills, and then the clip fades in, plays twice with no seam
      between the plays, and settles to the still; a Season page stays still.
      A film played meanwhile doesn't stutter. Check that **on the parents'
      PC**: the walk of issue 896 could not measure it. Drop an FFmpeg onto
      Codecs while clips are being made: it installs with no refusal, and the
      clips go on. Turn the switch off: the stills are back. On again, a clip
      already made plays with no wait for a new one.
- [ ] Motion, what the walk of issue 908 could not check. **On the parents'
      PC**: scroll a long Genre page with the pointer over it, and it doesn't
      stutter; close dialogs, menus and messages, and none goes with a visible
      jump. In the player, the notices and the _Audio_ and _CC_ menus arrive
      smoothly, and the menus leave as smoothly. The Busy overlay, the Dialog
      loader and an error message arrive smoothly, wherever met. Watch a real
      film's clip at the turn between its two plays: nothing jumps. On a touch
      screen, if there is one, a tapped card sinks and doesn't stay grown.

## 6. The slot over the default

- [ ] Drop `ffmpeg.exe` and `ffprobe.exe` from the install directory's
      `resources\ffmpeg\` (`%LOCALAPPDATA%\Programs\@familyflixsource\`)
      onto the Component drop zone: the row reads **Uploaded**.
- [ ] Play `smoke.mkv` again: it still plays.
- [ ] Press ✕ on the Component row: it reads **Default** again.

## 7. The fuses

Quit the app. Open a Command Prompt in the install directory,
`%LOCALAPPDATA%\Programs\@familyflixsource\`, and quit the app after each check:

- [ ] `set ELECTRON_RUN_AS_NODE=1`, then `FamilyFlix.exe -e "console.log(1)"`:
      the app opens, not a Node prompt. Then `set ELECTRON_RUN_AS_NODE=`.
- [ ] `set NODE_OPTIONS=--inspect`, then `FamilyFlix.exe`: the app opens, and
      `netstat -ano | findstr 9229` finds nothing. Then `set NODE_OPTIONS=`.
- [ ] `FamilyFlix.exe --inspect`: the app opens, and
      `netstat -ano | findstr 9229` finds nothing.
- [ ] Create `resources\app\` holding a `package.json` of
      `{ "main": "main.js" }` and an empty `main.js`, then `FamilyFlix.exe`:
      the app opens on the library as before. Delete `resources\app\`.

## 8. Uninstall and reinstall

- [ ] Quit, then uninstall from _Settings → Apps_.
- [ ] `%APPDATA%\FamilyFlix\` is still there.
- [ ] Run the Installer again: the library is still there, films and all, and
      they play.
- [ ] Loading states, the reset, last because it erases the library: Settings
      → _Factory reset_, then _Erase everything_: the dialog locks, shows
      _Erasing everything_, and the app reloads on an empty library.
- [ ] The sync after a Factory reset: add the sandbox Library folder again.
      Every title in it comes back with its ratings, hearts and Status, read
      from its `_meta\familyflix-library.csv`.
- [ ] Rebuild whole, over the sandbox Library folder: a series there with a
      poster, a Season poster and a Still in its Title folder, hearted, one
      episode Watched. Note the size and modified time of
      `<sandbox>\_meta\familyflix-library.csv`. Settings → _Factory reset_,
      add the folder again, then _Done_: the series
      comes back with all three pieces of art, the heart and the Watched,
      and the sheet's size and modified time are unchanged.
- [ ] Rebuild edges, over the sandbox Library folder in the shell: open
      `<sandbox>\_meta\familyflix-library.csv` in a Dutch or German Excel,
      change one rating to `8,5` and give one title a diacritic, and save it
      as plain _CSV_ (`;`, cp1252). _Sync library_, then _Done_: the
      rating reads 9, the title spells its diacritic, and the sheet is
      rewritten `;` with decimal commas.
- [ ] Sheet in sight, over the sandbox Library folder in the shell: rename
      its `_meta\` to `Meta\`, put a `notes.txt` beside the sheet, and rate a
      film. A few seconds later `Meta\` is gone and `_meta\` holds both
      `familyflix-library.csv` and `notes.txt`. The Factory reset dialog lists four
      items under _What stays_, the sheet second.
- [ ] Backup round trip, over the sandbox Library folder in the shell: rename
      one title in the app and rate it, then _Back up library_ to a folder outside the
      sandbox. Settings → _Factory reset_, add the sandbox again, then
      _Import from spreadsheet_ with the backup's
      `_meta\familyflix-library.csv`: the title comes back under its new
      name with its rating, and review lists no Problem.
- [ ] Backup paths, over a sandbox holding a copy of the
      `server/src/import-backup/createImporter/v0.16.1-export/` fixture and
      the dev library's Title folders under one inner folder: add that
      inner folder and _Import from spreadsheet_ with the fixture's
      `Meta\familyflix-library.csv`. Every title comes back with its poster,
      backdrop, Season poster, Still and tracks, and review lists no
      Problem. A new backup is flat, one folder per title beside `_meta/`.

## 9. Back on the dev machine

- [ ] `node_modules/.bin/vitest run` is green.
- [ ] `npm run e2e` passes.

---

## 10. Publish

**Publishing the Draft release is the release** (log 17 Q48). Nothing reaches
the family before it, and the smoke is run against the draft's own Installer.

- [ ] On `main`, clean: `npm version minor` (or `patch`). The commit reads
      `chore: [release] v<version>` and the tag is `v<version>`.
- [ ] `git push --follow-tags`. The **Release** workflow runs on the tag,
      and only on a `v*` tag, never on a push to `main`.
- [ ] The workflow is green: the `draft` job, then both `package` legs
      (Windows and Linux), each through typecheck, tests and package.
- [ ] GitHub → Releases holds exactly **one** **Draft** `v<version>`, and it
      has all five files: `FamilyFlix-Setup-<version>.exe`, its `.blockmap`
      and `latest.yml` from the Windows leg, `FamilyFlix-x86_64.AppImage` and
      `latest-linux.yml` from the Linux leg. A second draft means the uploads
      split (issue #284). A failed leg is re-run; it uploads into the same
      draft.
- [ ] Download the draft's Installer and run steps 2 to 8 above against it.
- [ ] On the Deck, run step 12 against the draft's AppImage.
- [ ] Both halves passed: publish the draft. Only now is it on the
      **Release feed**. A failed Windows half blocks the release; a failed
      Linux half alone goes to step 13.

## 11. Update round-trip

Proves the feed end to end: a machine on the previous version is offered this
one and lands on it. On the target machine (step 2) install the **previous**
published Installer first: the round-trip needs a version to update from. The
Deck's round-trip is in step 12.

- [ ] The previous version opens and, at launch, the About card offers this
      release with **Update now**.
- [ ] Press **Update now**: the row reads _Installing and restarting…_, the
      app quits, and it relaunches by itself.
- [ ] The relaunch congratulates once, and the About card reads the new
      version.
- [ ] From v0.17.0 on, the **Quality sweep**: the previous version's films
      had no rung, and within a minute of the relaunch their posters carry a
      Quality tag, the library browsable all the while.
- [ ] The quit path: install the previous version again, let the offer
      arrive, then quit without pressing **Update now**. The next launch is on
      the new version.
- [ ] Turn the network off, press **Check for updates**: it answers
      _FamilyFlix couldn’t check for updates._, and nothing else changes.

---

## 12. The Linux half, on the Deck

On the Steam Deck in **Desktop Mode**, from the draft's own
`FamilyFlix-x86_64.AppImage`. Every step blocks the Linux half. Have
`release/smoke.mp4`, `release/smoke.mkv` and `release/smoke-hevc.mkv` (step
1), and the importer's fixture (`library.xlsx` and its `root/` folder), copied
onto the SD card.

From the second Linux release on (v0.14.0 is the first, and skips it), start
with the **previous** published AppImage installed as below, for the update
round-trip at the end.

- [ ] The README's _Installing on SteamOS_, its three steps as written:
      moved from `~/Downloads` to `~/Applications/`, made executable if it
      isn't already, opened once by double-clicking. No helper app. The
      double-click adds _FamilyFlix_ to the application menu.
- [ ] Launched from that menu entry, the app opens maximized on _Your
      library is empty_, and the window, the KDE taskbar and the menu entry
      all wear the **App mark**.
- [ ] `ps -ef | grep -i familyflix` shows no `--no-sandbox` (and no
      `--appimage-extract-and-run`): the sandbox and the AppImage runtime
      both hold.
- [ ] Moved to another folder and opened there once by double-clicking, the
      AppImage's menu entry still opens it; moved back, the same. After an
      update the entry still opens it too (the round-trip below).
- [ ] Settings → Import from spreadsheet over the fixture's `library.xlsx`
      on the SD card (`/run/media/deck/<label>/...`), its `root/` linked: it
      runs, and both films are in the library.
- [ ] A **Library folder** on the SD card, holding a copy of `smoke.mp4` in
      a folder of its own: it is synced and its film added. With the card
      ejected, its row reads _Can't be reached right now_; put back, the next
      sync reads it again.
- [ ] That film direct-plays.
- [ ] Put `smoke.mkv` and `smoke-hevc.mkv` there too, each in a folder of
      its own, and press _Sync library_: the first remuxes and plays, the
      second transcodes and
      plays. Note how smoothly it plays:
      **\*\*\*\***\_\_\_**\*\*\*\*** (VAAPI is wired later only if this stutters).
- [ ] The three smoke films' posters each read **720p**: the bundled
      ffprobe measures on Linux too.
- [ ] Settings → Storage → _Open folder_: the file manager opens
      `~/.config/FamilyFlix/media`.
- [ ] Settings → Playback → Codecs: the Component row's pill reads
      **Default**.
- [ ] Settings → About reads the version.
- [ ] From the second Linux release on, the update round-trip: on the
      previous AppImage, the About card offers this release with **Update
      now**. Press it: the app relaunches on the new version, the library is
      still there, the AppImage is still executable, and the menu entry still
      opens it.

## 13. A Windows-only release

Published only when the Linux leg or the Linux half of the smoke failed **and
the Windows half passed**. Never to skip the Deck smoke by choice, and never
the other way round: a failed Windows half blocks the whole release, and there
is no Linux-only release.

- [ ] Delete `FamilyFlix-x86_64.AppImage` and `latest-linux.yml` from the
      draft, whichever are there, so a broken AppImage never reaches the
      **Release feed**. The draft holds only the Installer, its `.blockmap`
      and `latest.yml`.
- [ ] The release notes say _Windows only; Linux follows in the next
      version_.
- [ ] The Linux problem is filed as an issue.
- [ ] Publish the draft.

The Deck stays on its current version: its **Update check** finds no Linux
metadata, quietly at launch and `refused` when pressed. The next release
carries both Platform builds again, and the Deck catches up.

## Maintainer notes

Kept here from the README, for the hands that build a release.

- **The reset repair** (log 78): the first release with the **Touched fill**
  says in its notes that a library synced before it may lack art in its
  **Title folders**, for any title settled by a pick in a review. One Fetch
  details of every title repairs it: the loop fills every title in its scope,
  and a pick in its review fills too. The app offers no repair of
  its own; _Reset round trip_ in Play walks it.
- **The replaced-art repair** (log 79): the first release with **Replaced
  art** replaces only what its own **Layout fill** writes from then on, so a
  Title folder filled before it keeps its old art when a new one is chosen.
  To repair a slot, delete its file from the Title folder; any change to
  the title, or a Fetch details, fills it again with the art the library holds, and
  from then on a new choice replaces it.
- **The App mark**: when the mark in `docs/handoff/brand/` changes, run
  `npm run electron:icon` by hand. It renders `electron/assets/icon.ico` and
  the favicon.
- **The Default component**: `npm run electron:ffmpeg` downloads the build
  `electron/packaging/ffmpegPin.json` names for this platform (gyan.dev's on
  Windows, BtbN's on Linux), refuses it unless its SHA-256 is the pin's, and
  extracts `ffmpeg`, `ffprobe` and the licence into the gitignored
  `electron/.ffmpeg/`. `electron:package` runs it anyway; once fetched it
  needs no network.
- **The package**: `electron:package` hands
  `electron/packaging/builderConfig.json` to `electron-builder` for the
  platform it runs on, with no `node_modules` inside; any platform other than
  Windows or Linux is refused.
- **AppImageLauncher**: if it ever added a FamilyFlix entry (an
  `appimagekit_<hash>-FamilyFlix.desktop` in `~/.local/share/applications/`)
  on the Deck, remove it: it launches the app with `--no-sandbox`.
