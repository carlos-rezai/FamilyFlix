# FamilyFlix — Component Specification (Design → Code Handoff)

This document maps the **FamilyFlix design prototype** (the `.dc.html` files in this
project) onto the codebase's **Atomic Design** architecture. It is the contract for the
1:1 translation: every prototype component listed here has a target folder, a typed prop
interface, variants/states, and the tokens it consumes.

The prototype is built as composable component files. Filenames are flat and
rung-prefixed (`prim.*`, `mol.*`, `feat.*`, `page.*`) because the prototype runtime
resolves components as siblings; the **Target path** column below is where each one lands
in `src/`.

---

## 1. Translation rules

- **Styling:** every visual value in the prototype is a CSS custom property from
  `tokens.css` (e.g. `var(--color-accent)`). In code these become the
  **styled-components `ThemeProvider`** theme; a `.styles.ts` file per component holds the
  styled blocks. No inline styles in the codebase — the prototype uses inline styles only
  because that is its authoring constraint.
- **Four-file shape:** each component →
  `Name/{index.ts, Name.tsx, Name.test.tsx, Name.styles.ts}`. Category folders
  (`primitives/`, `components/`) get a barrel `index.ts`.
- **Props:** each prototype component declares a typed `data-props` interface (the
  **Props** tables below are generated from those). `editor: null` props are
  data/callbacks (no design-time control); the rest are design knobs.
- **Presentational vs. container:** primitives and molecules are **pure/presentational**
  — they render from props and emit callbacks, hold no app state. All app state
  (movies, watch status, search/sort/filter, form fields, player position) lives in the
  **container** (`FamilyFlix.dc.html` → in code, feature hooks + a small store/context).
- **Icons:** the prototype inlines SVGs and maps a few by `name` inside `IconButton` /
  `TextField` / `FileField`. In code, lift each into its own component (one per icon)
  through a shared `IconBase` — see §3a.

---

## 2. Tokens — `tokens.css` → `src/tokens/`

| Group       | Prototype vars                                                                                                                                                                                                                                                                                  | Target                 |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Color       | `--color-bg`, `--color-bg-2`, `--color-surface`(`-2`,`-3`), `--color-border`(`-soft`), `--color-text`(`-dim`,`-faint`), `--color-accent`(`-hover`,`-press`,`-soft`,`-line`), `--color-focus-ring`, `--color-watched`, `--color-scrim`                                                           | `tokens/colors.ts`     |
| Typography  | `--font-serif` (Source Serif 4), `--font-sans` (Hanken Grotesk), `--font-mono` (JetBrains Mono)                                                                                                                                                                                                 | `tokens/typography.ts` |
| Spacing     | `--space-1..8` → 4/8/12/16/24/32/48/64 px                                                                                                                                                                                                                                                       | `tokens/spacing.ts`    |
| Radius      | `--radius-sm` 8, `--radius-md` 12, `--radius-lg` 18, `--radius-pill` 999                                                                                                                                                                                                                        | `tokens/radius.ts`     |
| Motion      | `--dur-instant` 80ms, `--dur-fast` 140ms, `--dur-base` 200ms, `--dur-hover` 260ms, `--dur-slow` 320ms, `--dur-screen` 240ms, `--dur-reveal` 900ms; `--ease-out` `cubic-bezier(.22,1,.36,1)`, `--ease-in` `cubic-bezier(.5,0,.75,0)`, `--ease-in-out` `cubic-bezier(.65,0,.35,1)` (step 75, §2a) | `tokens/motion.ts`     |
| Page layout | `--page-w` 960px, `--page-pad`, `--page-pad-hero`, `--page-head-gap` 8px, `--page-lede-gap` 28px, `--section-gap` 32px, `--modal-w` 640px, `--back-size` 44px, `--card-pad` 20px (`-lg` 26px, `-result` 30px 28px)                                                                              | `tokens/layout.ts`     |
| Runtime     | `--card-w`, `--poster-radius` (set per-render from props/tweaks)                                                                                                                                                                                                                                | component props        |

Assemble these into one `theme` object passed to `<ThemeProvider>`. Keep the names — they
already read as a semantic scale.

### Page layout tokens and `prim.PageColumn` (step 76, log 94)

One column, defined once, on every screen but the player. No screen sets a page width, a
centring or a hero padding of its own.

- **The column** is 960px (`--page-w`), centred. It opens `--space-4` down, so its heading stands
  on the pinned **Back button**'s line, at the column's edge; no lede is indented.
- **A hero column** (Movie, Series) opens 130px down, under the backdrop.
- **Every vertical scroller keeps its gutter**: `scrollbar-gutter: stable`, menus and lists
  included; a page's own scroller says `stable both-edges`, so its column stays centred in the
  window.
- **Dialogs** that were 600px or 680px are 640px (`--modal-w`).
- `node docs/handoff/lint-layout.js` checks the prototype. In the app an ESLint rule of our own,
  `familyflix/page-layout`, does (log 94 Q34).

`prim.PageColumn` → `primitives/PageColumn/`. Structural: no states. Beside the column it holds
the room the pinned Back needs (`--back-size` and `--space-4`), so a narrow window never slides a
heading under it; a hero column opens below Back and holds none.
Props: `hero?` (the taller top padding), `layer?` (lifted above a backdrop: `position: relative;
z-index: 10`), `row?` (children side by side, `--space-7` apart, the poster beside the details),
`children`.

### Brand assets — `brand/`

| Asset        | File                                                                       | Target                                                                                                                                                |
| ------------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Wordmark** | drawn inline (library header, About card) — no file                        | `layouts/` and `AboutSection`                                                                                                                         |
| **App mark** | `brand/familyflix-mark.svg`, previews `familyflix-mark-{256,512,1024}.png` | `electron/assets/icon.ico` and `public/favicon.ico`, rendered; through `electron/packaging/`, the packaged exe, the **Installer** and the uninstaller |

The **App mark** is the Wordmark reduced: its two F's, `--color-text` (`#f3ece0`) then
`--color-accent` (`#d97a4e`), Source Serif 4 at 700 outlined to paths, on a `--color-bg`
(`#14110d`) square with a 22% corner radius. The SVG carries no `<text>` and no font
reference, so it renders the same on a machine without the font. It is what the OS draws —
window, taskbar, Alt+Tab, shortcut, browser tab — and never appears on a screen that draws
the Wordmark. The icons are rendered from the SVG by a script; change the SVG, then re-run
the script — never edit a rendered icon.

---

## 2a. Interaction & motion contract

Every interactive component follows the same three-state model. Do not invent per-component
variations — if a new component needs a state, extend this section first.

### The rule: buttons signal with colour, cards signal with elevation

| Surface                                                        | Hover                                                                                                                               | Press                                                                   | Focus (keyboard)                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------- |
| **Controls** (Button, Chip, IconButton, FilterDropdown)        | fill (and border) shift, **no shadow**; `Chip` does not rise, `IconButton` swells to `1.06`, the `Fab` to `1.05`                    | background darkens + `scale(.98)` (IconButton/checkbox `.92–.94`), 60ms | 3px `--color-focus-ring` ring            |
| **Cards** (PosterCard, ContinueCard, SeasonCard, PlaylistCard) | the frame grows to `scale(1.035)` under a sheen, with a deeper shadow and a 1px `--color-accent-line` ring; the art zooms to `1.07` | the frame sinks to `scale(.985)` in `--dur-instant`                     | as hover, plus a 2px outline, 4px offset |
| **Row cards** (EpisodeRow, PlaylistItemRow)                    | deeper shadow + `--color-accent-line` border, **no `transform`**                                                                    | back to the resting shadow                                              | 2px outline                              |

The vocabularies are deliberately disjoint. A Control's hover never adds a shadow; a Card
never recolours its fill. This is what keeps a dense grid of posters readable next to a row of controls.

### Cards (step 75, log 93)

Nothing lifts: an element that moves out from under the pointer flickers at its lower edge, and a
scale only enlarges what is pointed at. In `tokens.css` these are `.ff-card` (the root),
`.ff-card-frame` and `.ff-card-img`; in code, three fragments in `styles/interactionStates`,
`cardRoot`, `cardFrame(Root)` and `cardArt(Root)`.

- **The hover is the root's**, so the title under a poster grows it too. A hovered card takes
  `z-index: 2` and is drawn over its neighbours.
- **The frame** grows over `--dur-hover`. At rest its shadow is `0 6px 20px rgba(0,0,0,.35)`; hovered,
  `0 24px 48px -12px rgba(0,0,0,.75)` and `0 0 0 1px --color-accent-line`. The sheen is its
  `::after`, white at 9% to 0% over the top 45%.
- **The art** zooms over 600ms, slower than its frame. A SeasonCard has no art layer and no zoom;
  a PlaylistCard zooms its collage.
- **A pointer that can hover** (`@media (hover: hover)`) gets the scale, the sheen and the ring; a
  touch screen gets the press alone.
- **In an edit mode the card stands still** (`.ff-card--still`) on its resting shadow, and its round
  buttons answer.
- **Reduced motion:** no growth, no zoom, no sinking; the shadow, the ring and the colours still
  change, at once.
- **No entrance**: every card in view paints at once, never one after another.

### Timing

| Duration        | For                                                                                 |
| --------------- | ----------------------------------------------------------------------------------- |
| `--dur-instant` | a Card's press                                                                      |
| `--dur-fast`    | a colour, a small control, a menu, every exit                                       |
| `--dur-base`    | a scrim, a fade, the Toggle, the ProgressBar                                        |
| `--dur-hover`   | a Card's hover, a Row card's shadow                                                 |
| `--dur-slow`    | a dialog, a snackbar, the player's chrome, notices, Up next card and subtitle shift |
| `--dur-screen`  | a screen arriving                                                                   |
| `--dur-reveal`  | the Backdrop clip over its still                                                    |

- **A Control's press is 60ms**, its own. Press is always faster than hover: the asymmetry is what
  makes a control feel physical rather than laggy. Do not equalise them.
- What arrives or moves takes `--ease-out`, what leaves `--ease-in`, what does both
  `--ease-in-out`. Never `linear` (reads cheap), never `--ease-in` on an entrance. Loops (the
  spinner, the indeterminate bar, the logo's beat) keep their own.
- **The Welcome splash** keeps its own three curves and every time in its timeline (§5b).

### Arriving and leaving

Each keyframe is defined once: in `tokens.css` here, in `GlobalStyle` in the app.

| What                               | Arrives                                      | Leaves (`--dur-fast` `--ease-in`)           |
| ---------------------------------- | -------------------------------------------- | ------------------------------------------- |
| Scrim, Busy overlay, Dialog loader | `ffFade`, `--dur-base`                       | a scrim: `ffFadeOut`; the other two at once |
| Dialog                             | `ffPop`, `--dur-slow`: up 12px, from `.97`   | `ffPopOut`                                  |
| Menu                               | `ffMenu`, `--dur-fast`: down 6px, from `.97` | `ffMenuOut`                                 |
| Snackbar                           | `ffSnackIn`, `--dur-slow`: up 14px           | `ffSnackOut`                                |
| Screen, all but the player         | `ffScreen`, `--dur-screen`: opacity only     | none                                        |
| Player notices, Up next card       | `ffPop`, `--dur-slow`                        | none                                        |

- **The prototype draws no exit**, only what mounts. Each goes back along the way it came. The app
  keeps a closed thing drawn for `--dur-fast` with `useExit`.
- **A thing on its way out is only a picture**: `inert`, `aria-hidden`, its focus already returned,
  its caller already told, Escape already let go. It keeps its words until it is gone. Opening
  again meanwhile is a new opening, its content fresh.
- **A screen fades and never slides**: a transform would break the sticky headers and the fixed
  corner buttons. From one season to another, or one genre to another, nothing fades.
- **Under reduced motion** everything comes and goes at once, with nothing held.

### Accent derivation — important

`--color-accent` is **themeable** (the `accentColor` prop on the app root). The hover, press,
soft, line and focus-ring values are **derived from it at runtime**, not hardcoded:

| Var                    | Derivation                        |
| ---------------------- | --------------------------------- |
| `--color-accent-hover` | accent lightened 18% toward white |
| `--color-accent-press` | accent darkened 12% toward black  |
| `--color-accent-soft`  | accent at 14% alpha               |
| `--color-accent-line`  | accent at 32% alpha               |
| `--color-focus-ring`   | hover value at 55% alpha          |

`tokens.css` ships the defaults for the stock accent (`#d97a4e`); `FamilyFlix.dc.html`
recomputes all five from the themed accent and sets them on the app root. **In code, do the
same in the theme factory** — if you alias hover to the base accent, every primary button
silently loses its hover state.

### Accessibility

- Focus rings use `:focus-visible` only (no ring on mouse click).
- Hover is never the sole carrier of information — every hover-revealed affordance
  (e.g. the EpisodeRow play overlay) has a non-hover equivalent (the row is clickable).
- `tokens.css` carries a global `prefers-reduced-motion: reduce` block that collapses all
  durations to ~0 and every `animation-delay` to 0. Port it; don't reimplement per component. The
  cards' scale and zoom are the one addition to it, dropped there too.

---

## 3. Primitives (atoms) → `src/primitives/`

### Button — `prim.Button.dc.html`

Target: `primitives/Button/` · **used** by MovieForm (Save/Cancel), MoviePage (Play),
SettingsPage (Update/Check), ImportFlow (Start/Cancel/Finish), ExportModal (Export/Cancel/Done).
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | string | "Button" | |
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'danger'` | primary | primary = accent fill; secondary = bordered; ghost = text-only; danger = bordered, danger-colored |
| `size` | `'md' \| 'lg'` | md | md = 50px/radius-md; lg = 58px/radius-pill |
| `icon` | `'none' \| 'play'` | none | optional leading glyph |
| `fullWidth` | boolean | false | stretch to container |
| `disabled` | boolean | false | muted fill, no hover/click |
| `busy` | `'idle' \| 'waiting' \| 'shown'` | idle | the **Busy phase** (log 53); button form only, never on the link. `waiting`: disabled, `aria-busy`, the idle label, the variant's face kept (not the muted disabled fill), `cursor: progress`. `shown`: `busyLabel` in a span with `aria-live="polite"` and the shine. With a `busyLabel`, both labels are laid out in one grid cell at every phase, the one not drawn `visibility: hidden` and `aria-hidden`, so the button is always as wide as its wider label (log 71). `onClick` never fires while busy |
| `busyLabel` | string | `label` | the _-ing_ form: _Saving…_, _Adding…_, _Clearing…_, _Deleting…_, _Erasing…_, _Testing…_, _Exporting…_ |
| `onClick` | () => void | — | |

States: hover (background lightens per variant), press (darkens + `scale(.98)`),
focus-visible (accent ring), disabled (muted fill, no state changes). **No hover lift or
shadow** — see §2a. Primary hover/press come from `--color-accent-hover` / `-press`.

**Busy** (log 53, from `handoff-loading-states/`): the button never draws the FF mark. The
shine is a moving `mask-image` over the label in the button's own ink, so one rule serves
every variant; the handoff's `background-clip: text` gradient in one fixed ink is not used
(wrong on the bordered `danger`). Nothing is measured: an idle button whose busy label is the wider (_Add_, _Skip all_) is a few pixels wider than the prototype draws it, and no press grows it. Under reduced motion it fades, with its own keyframes that
`GlobalStyle`'s `*` rule does not collapse. Shown only under **Loader timing**
(`useDelayedBusy`: nothing for 300ms, then held 500ms). No _Saved ✓_ face. The callers:
the Movie form's save (_Add to library → Adding…_, _Save changes → Saving…_), the Clear
dialog (_Clear details → Clearing…_), _Test connection → Testing…_, Library folders'
_Add → Adding…_ (with _Browse…_ disabled beside it), the Export dialog (_Export as CSV →
Exporting…_), the Delete dialogs (_Delete movie / Delete series → Deleting…_) and the
Reset dialog (_Erase everything → Erasing…_). Not _Check for updates_. The handoff's
_Save movie_, _Clear metadata_ and _Delete folder_ are not the app's words.

### IconButton — `prim.IconButton.dc.html`

Target: `primitives/IconButton/`
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `icon` | `'heart'\|'heart-filled'\|'gear'\|'more'\|'back'\|'close'\|'plus'` | heart | extend via Icon atom |
| `size` | number | 46 | square px |
| `variant` | `'ghost' \| 'outline'` | ghost | |
| `active` | boolean | false | pressed/selected surface |
| `title` | string | "" | tooltip / a11y label |
| `onClick` | () => void | — | |

### Chip — `prim.Chip.dc.html`

Target: `primitives/Chip/` · genre selector chips + static genre tags.
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | string | "Chip" | |
| `selected` | boolean | false | accent-soft fill + accent text |
| `size` | `'sm' \| 'md'` | md | sm = tag, md = selectable |
| `onClick` | () => void? | — | omit for static tag (cursor default) |

### TextField — `prim.TextField.dc.html`

Target: `primitives/TextField/`
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | string | "" | |
| `placeholder` | string | "" | |
| `icon` | `'none'\|'search'\|'folder'\|'sheet'` | search | optional leading icon |
| `mono` | boolean | false | monospace (file paths) |
| `rounded` | boolean | true | pill vs. radius-md |
| `height` | number | 46 | |
| `onInput` | (e) => void | — | |

### Textarea — `prim.Textarea.dc.html`

Target: `primitives/Textarea/` · props: `value`, `placeholder`, `minHeight` (96), `onInput`.
**Used** by MovieForm (Description). IconButton is **used** for the back-arrows on
MovieForm/SettingsPage/ImportFlow.

### StarRating — `prim.StarRating.dc.html`

Target: `primitives/StarRating/` · **display only**: a 0–100 percent drawn as five stars at
the exact score, never rounded (log 82). Each star is a `size`-px `StarIcon` (§3a, log 83)
filled `starFill(rating, n)`, `clamp(rating / 20 − (n − 1), 0, 1)` of itself, in the accent;
no glyph, overlay or clip. The SVG star's left and right points touch its box's edges, so a
share of the box is that share of the star you see: a 54 fills two stars and 70% of the
third; a household 3½ ★ (70) fills the fourth to its centre line, exactly half the star, at
13px and at 22px alike. The stars are spaced by the flex gap (`size × 0.14`).
`showValue` prints the number by `valueScale`: `points` (the default) the **Score label**,
the rating out of ten to one decimal (`toScoreLabel`): `5.4`, `7.0`, a stored `0` as `0.0`;
`percent` the **Percent label**, the rating as a whole percent (`toPercentLabel`): `87%`, a
3½ ★ `70%`. **Unrated** (`null`) keeps the five dim stars and drops the number and the tag.
`tag` (`TMDB`) follows either number.
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `rating` | number (0–100) \| null | 54 | percent; `null` is Unrated |
| `size` | number | 14 | star px |
| `showValue` | boolean | false | append the number, "5.4" or "54%" |
| `valueScale` | `'points'` \| `'percent'` | `'points'` | the Score label or the Percent label |
| `tag` | string | none | a word after the number, "TMDB" |

### ProgressBar — `prim.ProgressBar.dc.html`

Target: `primitives/ProgressBar/` · props: `percent` (0–100), `indeterminate` (bool),
`height` (5), `track` (bool). Determinate fills to `percent`; **indeterminate** renders an
animated sliding segment (no value) for unknown-total work — use it during a discovery/scan
phase, then switch to determinate once the total is known. The fill eases over `--dur-base`
`--ease-out`; the segment keeps its own 1.25s loop. Used on poster cards (watch
progress), the player scrubber base, and the Import scan/import phases.

### StatusBadge — `prim.StatusBadge.dc.html`

Target: `primitives/StatusBadge/` · props: `kind` (`'watched'`), `size` (30). Round
check badge. In-progress state is shown by `ProgressBar`, not a badge.

### MetaTag: `prim.MetaTag.dc.html`

Target: `primitives/MetaTag/` · props: `label` (string). A word in a hairline box: sans
11px, weight 600, `.04em` spacing, line-height 1, `2px 6px` padding, a 1px `border`-token
hairline, a 4px radius, `textDim`, no fill. Never a control, never focusable. Draws a
title's **Video quality** on the Poster card.

### Toggle — `prim.Toggle.dc.html`

Target: `primitives/Toggle/` · a switch atom. Props: `checked` (boolean),
`onToggle` (callback). `role="switch"` + `aria-checked`; knob slides, track fills accent
when on, both over `--dur-base` `--ease-out`. Used in Settings → Subtitles ("Turn on automatically"); reuse for any on/off
setting.

### Checkbox: `prim.Checkbox.dc.html`

Target: `primitives/Checkbox/`, in the `primitives` barrel (log 85). A tri-state tick: a
`<button role="checkbox">` with `aria-checked` `true`, `false` or `mixed`. Props: `checked`
(`boolean | 'mixed'`), `label` (its accessible name; no visible text), `onChange`,
`disabled`. Drawn by the **Library tree** on a row while Select is on, a Library folder's
`mixed` when only some of its titles are picked. Built with the tree's Select (plan
phase 6); the prototype is carried now.

### LogoLoader: `prim.LogoLoader.dc.html`

Target: `primitives/LogoLoader/`, in the `primitives` barrel (no per-unit `index.ts`, the
handoff's suggestion notwithstanding). The **Logo loader** (log 53): the two F paths of
`brand/familyflix-mark.svg`, F1 in `text` and F2 in `accent`.
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | number | 48 | width px; height `size × 424/704`, or `size` with `tile` |
| `progress` | number? | none | 0–1: the mark fills left to right (determinate, both Fs at 20% under a full copy clipped by `scaleX(progress)`, `--dur-slow`). Left out, the Fs take turns rising (indeterminate, `ffLogoBeat` 1.3s, F2 0.22s behind) |
| `tone` | `'brand' \| 'current'` | brand | `current`: both Fs in `currentColor` |
| `tile` | boolean | false | the app-icon tile behind the mark (`bg`, radius 22%) |
| `label` | string? | none | 15/600 `text`, under the mark |
| `detail` | string? | `NN%` with `progress` | 13 `textFaint`, tabular numbers |
| `inline` | boolean | false | mark and text in a row (gap 8), not a column (gap 14) |

`role="status"`, `aria-live="polite"`, `aria-label` the label plus the detail (_Loading_
when neither); the visible mark and text `aria-hidden`. The clip path's id comes from
`useId`, stripped of characters a `url(#…)` reference can't carry, so two loaders on a page
never share one. Mounts with a `--dur-base` pop-in that collapses under reduced motion like every
other animation; the beat instead fades (opacity only, no movement), with its own keyframes
that `GlobalStyle`'s `*` rule does not collapse, so it never freezes at its dimmest frame.
**Never drawn inside a button** (a **Busy button** shines its label instead). Callers: the
**Dialog loader** (64px). The **Start-up splash** draws the same mark at 88px with `tile`,
but as static HTML in the shell (`electron/splashPage/`), not this atom. The determinate
mode ships with no caller: nothing reports a count yet.

---

## 3a. Icons → `src/primitives/Icon/`

Icons are **atoms**: one component per icon, all funneled through a shared `IconBase`, all
colored with `currentColor`. The prototype inlines the raw SVGs (and maps a few by name
inside `IconButton`/`TextField`/`FileField` as an authoring shortcut) — in code, lift each
one into its own component. Every `<path>` you need is already sitting in the `.dc.html`
files; this section is just the inventory + the contract.

### IconBase contract

```tsx
// primitives/Icon/IconBase.tsx
type IconProps = {
  size?: number;
  title?: string;
} & React.SVGProps<SVGSVGElement>;

export function IconBase({ size = 20, title, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

// primitives/Icon/HeartIcon.tsx
export const HeartIcon = (p: IconProps) => (
  <IconBase {...p}>
    <path d="M12 21.35l-1.45-1.32C5.4 …" fill="currentColor" />
  </IconBase>
);
```

Rules:

- **`currentColor` only** — never hardcode `fill`/`stroke` hex. An icon inherits the
  surrounding text `color`, so it works on accent buttons, dim captions, and white player
  chrome with zero variants. (The prototype already uses `stroke="currentColor"` /
  `fill="currentColor"` for this reason.)
- **`size` prop** (number → px), default `20`. `strokeWidth` stays per-icon (most are 1.6–2).
- **a11y:** decorative icons render `aria-hidden`; pass `title` for a meaningful one.
- Stroke icons keep `stroke-linecap="round" stroke-linejoin="round"`; fill icons (heart,
  play, status check) use `fill="currentColor"`.

### Inventory (pulled from the prototype)

| Icon                               | Style         | Used by (prototype)                                                     |
| ---------------------------------- | ------------- | ----------------------------------------------------------------------- |
| `SearchIcon`                       | stroke        | SearchBar / TextField                                                   |
| `ChevronLeftIcon` (back)           | stroke        | page headers, MoviePage, player, import, form                           |
| `ChevronDownIcon` (caret ▾)        | text/stroke   | FilterDropdown, SubtitleRow (currently the `▾` glyph)                   |
| `GearIcon`                         | fill          | LibraryPage maintenance menu                                            |
| `PlusIcon`                         | stroke        | "Add" affordances                                                       |
| `CloseIcon` (✕)                    | stroke        | modal close, remove-row buttons, the Continue card's _Remove_           |
| `PencilIcon`                       | stroke        | RowEditButton                                                           |
| `MoreIcon` (3-dot)                 | fill          | MoviePage and SeriesPage edit/delete menus, EpisodeRow                  |
| `HeartIcon` / `HeartOutlineIcon`   | fill / stroke | PosterCard fav, MoviePage fav, Favorites header                         |
| `CheckIcon`                        | stroke        | StatusBadge (watched), watched toggle, export success, "All done"       |
| `PlayIcon` / `PauseIcon`           | fill          | Play button, ContinueCard badge, player                                 |
| `SkipBackIcon` / `SkipForwardIcon` | stroke        | player ±10s                                                             |
| `PreviousIcon` / `NextIcon`        | fill          | player Previous / Next episode: a solid triangle against a bar          |
| `ListIcon`                         | stroke        | the player's **Player list** button: three lines, each led by a dot     |
| `VolumeIcon` / `VolumeMuteIcon`    | stroke/fill   | player volume                                                           |
| `CaptionsIcon` (CC)                | stroke        | player subtitles                                                        |
| `FullscreenIcon`                   | stroke        | player                                                                  |
| `FolderIcon`                       | stroke        | Add-movie hint, Import root field                                       |
| `SpreadsheetIcon`                  | stroke        | Import sheet field, Export filename                                     |
| `VideoIcon`                        | stroke        | FileField (video)                                                       |
| `ImageIcon` (poster)               | stroke        | FileField (poster)                                                      |
| `FileIcon`                         | stroke        | FileField (generic), SubtitleRow                                        |
| `DownloadIcon`                     | stroke        | Export dialog header                                                    |
| `StarIcon`                         | fill          | StarRating, RatingPicker, the Rating pill, the Enrichment note          |
| `PlaylistIcon`                     | stroke        | PlaylistTag, PlaylistButton, the empty Playlist card, the player's chip |
| `RepeatIcon`                       | stroke        | the Loop pill, a looping Playlist card's tag                            |

`StarIcon` (log 83): one SVG star traced from the `★` glyph on the 24×24 box, its left and
right points on the box's edges (x 0 and x 24) and its top point on the centre line, so a
percent of the box is that percent of the star you see:
`M12 0.59L14.83 9.31L24 9.31L16.58 14.69L19.42 23.41L12 18.02L4.58 23.41L7.42 14.69L0 9.31L9.17 9.31Z`.
`filled` (0–100, default 100) is drawn as a hard left-to-right split, a `linearGradient`
with two stops at the same offset (`filled`%); its id comes from `useId`, so two stars on a
screen never share one. The filled share is `currentColor`, the rest
`rgba(255, 255, 255, 0.22)`. Named `filled` because `IconProps` spreads `SVGProps`, whose
`fill` is the SVG paint. Every drawn star is a `StarIcon`: the strips' by `starFill`, the
Rating pill's (14px) and the Enrichment note's (13px) full. `mol.FieldDiff`'s `3½ ★` is copy
in a value cell, not a drawn star, and stays.

`prim.Icon.dc.html` (log 85) draws five of these by `icon` name for the **Library tree**:
`folder`, `video`, `image`, `chevron-right` and `arrow-up`, each the path of the code's
`FolderIcon`, `VideoIcon`, `ImageIcon`, `ChevronRightIcon` and `ArrowUpIcon`. The name is the
prototype's shortcut only; the tree imports those five components, and no icon is new.

It also draws `pencil` (log 87), a new `PencilIcon`: the paths
`M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17v3z` and `M14.5 7.5l3 3`, stroke 1.8. `CloseIcon` is
built for the same step, from the ✕ `mol.ContinueCard` inlines: `M6 6l12 12M18 6L6 18`,
stroke 2.4.

And three for the **Playlists** (log 89): `playlist`, a new `PlaylistIcon` (three lines and a
small play triangle), `repeat`, a new `RepeatIcon` (two arrows in a loop), and `plus`, the
existing `PlusIcon`. Both new ones take the prototype's paths at stroke 1.8.

(`heart` ships as two components — filled and outline — rather than a `filled` prop, since
they're used independently; your call if you'd rather one component with a boolean.)

### Consequence: `IconButton` takes the icon as a child, not a `name` enum

The prototype's `prim.IconButton` switches on an `icon` string internally — that was an
authoring shortcut. In code, make it composable so it stays a dumb chrome atom:

```tsx
<IconButton label="Favorite" onClick={…}><HeartIcon /></IconButton>
```

Same for the PosterCard favorite toggle (pass `HeartIcon` vs `HeartOutlineIcon`) and the
`FileField` video/poster glyphs (pass the component, don't switch on a string). For the few
genuinely data-driven spots, keep a tiny local lookup (`{ video: VideoIcon, poster:
ImageIcon }[kind]`) rather than a global string registry — per-component imports keep
tree-shaking and autocomplete.

---

## 4. Molecules → `src/components/`

### PosterCard — `mol.PosterCard.dc.html` ✅ wired (3 call sites)

Target: `components/PosterCard/` · composes StarRating + StatusBadge + ProgressBar +
MetaTag + a favorite toggle. The library's primary tile.
| Prop | Type | Notes |
| --- | --- | --- |
| `movie` | `{ title, g1, g2, rating, ratingSource, scoreScale, watched, progress, favorite, posterUrl, backdropUrl, quality }` | `g1/g2` = poster gradient stops; `posterUrl` (or `null`) a layer over them — none draws the **Default poster**; `backdropUrl` (or `null`) is never drawn here, only warmed; `quality` (or `null`) the **Video quality**; `scoreScale` (`'points'` \| `'percent'`) the number beside the stars |
| `onOpen` | () => void | navigate to detail |
| `onToggleFav` | () => void | stops propagation internally |
| `onWarm` | () => void (optional) | the **Warm start**: fired on pointer enter and on focus, never on a click or Enter alone; the grid, the carousels and a genre's titles pass `warmArt(backdropUrl)`, a Continue card none |

States: hover (the frame grows and the art zooms, §2a), press (the frame sinks to `.985`),
focus-visible (as hover, with an offset outline on the card root), watched (badge), in-progress (bottom bar),
favorite (filled heart; the heart button has its own scale hover/press), no poster (the
**Default poster** with the title overlay; a poster url draws neither). The Star row is a
flex row (`space-between`, centred): the stars left, a `MetaTag` with the `quality` right,
none when it is `null`. The stars' number follows `scoreScale`, handed to `StarRating` as
`valueScale` (log 83): `points` prints the **Score label**, `8.7`; `percent`, set under
**Half-star bands**, the **Percent label**, `87%`; the `TMDB` tag after either for a TMDB
rating, no number when **Unrated**. The art and the accessible name are unchanged. Its poster is a
**Lazy poster**: the card passes `Artwork` `lazy`, so the `<img>` carries `loading="lazy"`
and is asked for only as it nears the screen, down a grid or along a row (log 77).

### Default poster

A title with no poster draws the **Default poster**: its own `gradientFromId` gradient with
the FamilyFlix **Wordmark** centred on both axes, plus whatever caption the surface already
draws. Drawn in CSS, never stored, exported or written back.

- **Where it appears:** every poster frame — the Poster card (`mol.PosterCard`), the Continue
  card (`mol.ContinueCard`, the movie's poster or an episode's series poster), and the poster
  frame of `page.MoviePage` and `page.SeriesPage`.
- **Where it doesn't:** the detail backdrops, the player's art layer, the Season card,
  `EpisodeRow`, `UpNextCard` and the Enrichment candidates — each keeps the plain gradient.
  The Season card layers its own **Season poster** over that gradient when it has one, and
  with none draws the gradient alone.
- **The Wordmark:** `Family` in `--color-text`, `Flix` in `--color-accent`, serif 700, the
  header's markup. On the tile it is `11cqmin` (11% of the frame's shorter side — the frame is
  a size container), `opacity: .9`, `text-shadow: 0 1px 8px rgba(0,0,0,.55)` (the title
  overlay's), and `aria-hidden` — the surface's own name stands alone.
- **The layered url:** a poster or backdrop url is a background layer **over** the gradient,
  never in place of it, so an image that fails to load shows the gradient with no script.
  The Continue card anchors its layer at `center 25%`.
- **`lazy`:** `Artwork`'s `image` mode draws its `<img>` with `loading="lazy"` when the
  caller passes `lazy`, and with no `loading` attribute otherwise; with no url there is no
  `<img>` and the layers are unchanged. The Poster card sets it; the detail poster frames,
  the Continue card and the Season card, each its page's first paint, never do. No
  `decoding` hint (log 77).

### ContinueCard — `mol.ContinueCard.dc.html`

Target: `components/ContinueCard/` · wide 16:10 resume tile.
Props: `movie { title, g1, g2, resumeLabel, progress, posterUrl }`, `onOpen`. `posterUrl`
is drawn at `cover`, anchored `center 25%`, over the gradient; none draws the **Default
poster** under the existing scrim.

**Continue edit** (log 87) adds `editing` (default `false`), `onRemove` and `removeRef`.
The root is the Poster card's: a `div` with the button role, a tab stop, the title as its
name, and Enter and Space through `openOnKey`, because a button can't hold a button. While
`editing` it drops all four, `onOpen` is never called, and the poster takes no pointer: it
stands still on its resting shadow (§2a), with the default cursor; the title, the resume label and the track are drawn as
they are. The play badge gives way to **Remove** in its place (top right, 12px in): an
`IconButton` at 40px, `rgba(18, 14, 10, .72)` under a 1px `rgba(255, 255, 255, .28)` ring and
a 4px blur, `CloseIcon` at 18 in white; hover a `danger` fill and ring with `#1a1109` ink and
no growth, press `scale(.94)`, the 3px focus ring. Its `aria-label` is _Remove “{title}” from
Continue Watching_ (an episode's card says its own title, _Harbor & Vine · S02E04_), its
`title` _Remove from Continue Watching_. It ignores a repeated keydown, so a held Enter
removes one title.

**A playlist's card** (log 89) is a third face, beside a movie's and an episode's: with
`playlist` and `collage` given, the art is a `PosterCollage` in place of the poster and its
Wordmark, and a `PlaylistTag` sits top left, 12px in. The title is the playlist's name, the
label _3 of 9 · Resume S01E04_ (a movie: _2 of 3 · Resume Comet Season_; with no position,
_Up next_ for _Resume_), and the track the share of the whole queue. A press plays. It takes
part in Continue edit as the others do.

### PosterCollage: drawn inline in `mol.PlaylistCard` and `mol.ContinueCard`

Target: `components/PosterCollage/` · the first four titles' posters as one picture (log 89),
the same in both cards: one fills the frame, two stand side by side, three put the last across
the foot, four make a 2x2; a 1px `rgba(0, 0, 0, .4)` line between tiles, none at the edge. A
tile with no poster draws its gradient, without the Wordmark. Props: `tiles`, in order.

### PlaylistTag: drawn inline in `mol.PlaylistCard` and `mol.ContinueCard`

Target: `components/PlaylistTag/` · the 26px _PLAYLIST_ pill that keeps a playlist from being
taken for a film: `PlaylistIcon` at 14, 11px/700 capitals, white on `rgba(18, 14, 10, .72)`
under a 1px `rgba(255, 255, 255, .22)` ring. `loop` adds `RepeatIcon` at 14 after the word.
Props: `loop?`.

### PlaylistCard: `mol.PlaylistCard.dc.html`

Target: `components/PlaylistCard/` · a playlist in the Playlists tab's grid, at the Poster
card's size, hover and focus (its collage is the art that zooms): `PosterCollage`, a scrim, `PlaylistTag` top left, and the name
(18px serif, two lines at most) over _3 titles · 5h 10m_ at the foot. An empty playlist draws
`PlaylistIcon` at 44 and _Empty_. Its name is _Playlist “{name}”, {meta}_.
While `editing` it doesn't open and stands still, as the Continue card, and a round 40px **Delete**
stands top right: the Continue card's _Remove_ with `BinIcon` at 18, named _Delete “{name}”_,
its tooltip _Delete playlist_.
Props: `playlist { name, meta, loop, collage }`, `editing`, `onOpen`, `onRemove`.

### PlaylistItemRow: `mol.PlaylistItemRow.dc.html`

Target: `components/PlaylistItemRow/` · one title of a playlist, in playing order, in the
Episode row's shape: its position, a 120px 16:9 thumbnail (the **Backdrop**, else the
gradient), the title over its line (_2020 · 1h 38m_; _3 seasons · 24 episodes · 19h 12m_; _8
episodes · 6h 24m_), a tag (_Movie_, _Series_, _Season 2_) and a 36px ⋯ named _More for
{title}_, opening a 240px `Menu`. The row the playlist is on has an `accent-line` border, its
position in `accent`, and a third line: _Resume · S01E04_ or _Up next · S01E04_, for a movie
_Resume_ or _Up next_; one not started says _Up next_ on its first row. A press opens the
title's page; the ⋯ and its menu stop it. A **Row card** (§2a): hovered, its shadow deepens and its
edge lights, and it never moves. It stands above the rows below it until its menu's panel is gone.
Props: `item`, `menuItems`, `onOpen`. `Menu` owns whether it is open, as on `EpisodeRow`.

### PlaylistButton: `mol.PlaylistButton.dc.html`

Target: `components/PlaylistButton/` · what opens the playlists menu on a title's page (log
89). `round` is a `CircleToggle` as a menu's trigger, with `PlaylistIcon` at 24, beside the
heart on the Movie and Series pages; `pill` is the 38px _Playlists ▾_ beside **Watched ▾** on
the Season page. `accent` when the title is in any playlist. Its name and tooltip: _Add to
playlist_, _In 1 playlist_, _In 3 playlists_. The `Menu` is 260px, left-aligned under `round`
and right-aligned under `pill`: a `checked` `MenuItem` for each playlist, a `MenuDivider`,
then _New playlist…_. Presentational: `features/playlists/AddToPlaylist` reads the playlists
and owns the presses. Props: `variant`, `inCount`, `children` (the `MenuItem`s).

### PlaylistNameModal: `mol.PlaylistNameModal.dc.html`

Target: `components/PlaylistNameModal/` · the dialog that names a playlist, over a `narrow`,
`bare` `Modal` with its focus on the field: _New playlist_ over _Name it now; add titles next.
You can change both later._, or _Rename playlist_ over _The name shows on its card and in
Continue Watching._; one TextField, the error under it (13px `danger`, `aria-live`), then
_Cancel_ (`ghost`) and _Create_ or _Rename_ (`primary`), never disabled. Enter accepts, Escape
and the scrim leave. Props: `open`, `mode`, `value`, `error`, `onInput`, `onConfirm`,
`onCancel`.

### ConfirmDialog: `mol.ConfirmDialog.dc.html`

Target: `components/ConfirmDialog/` · an "are you sure" for one press, its words from the
caller: a `narrow`, `bare` `Modal` with `role="alertdialog"`, a 24px serif heading, one line on
what is and isn't lost, then _Cancel_ (`secondary`) and the confirm (`danger`), the app's two
Buttons. Focus is on the card, `Modal`'s rule, so a stray Enter deletes nothing. Props: `open`,
`heading`, `body`, `confirmLabel`, `onConfirm`, `onCancel`.

### RowEditButton: `mol.RowEditButton.dc.html`

Target: `components/RowEditButton/` · the pill right after a row's heading that turns the
row's edit mode on and off (log 87). 36px tall, `min-width` 92px in both states so a press
moves nothing, 16px either side, 14px/600 sans. Off: `PencilIcon` at 16 and _Edit_ in
`text-dim` on a hairline; hover tints border and ink `accent`. On: _Done_ alone in `#1a1109`
on `accent`; hover brightens it. Press `scale(.96)`, the 3px focus ring. A toggle:
`aria-pressed`, and a name that says what a press does, _Edit Continue Watching_ / _Done
editing Continue Watching_. Presentational: the caller owns the mode.
Props: `editing`, `rowName`, `onClick`.

### SearchBar — `mol.SearchBar.dc.html`

Target: `components/SearchBar/` · wraps `TextField` (search icon).
Props: `value`, `placeholder`, `grow` (bool), `maxWidth`, `onInput`.

### FilterDropdown: `mol.FilterDropdown.dc.html` (Genre / Rating / Sort: 3 uses)

Target: `components/FilterDropdown/`
| Prop | Type | Notes |
| --- | --- | --- |
| `label` | string | leading caption ("Genre"); empty to omit |
| `value` | string | current selection text |
| `options` | `{ label, count?, selected, onSelect }[]` | menu items |
| `open` | boolean | controlled open state (container owns it) |
| `leadingStar` | boolean | a full 14px `StarIcon` in the accent before the value (Rating filter) |
| `menuWidth` | number | |
| `onToggle` | () => void | |

Its list opens on `ffMenu` and leaves as every menu does (§2a).

The browse header's three (log 73, `handoff-header-fit/`) are Genre, ★ Rating and Sort; the
_View_ pill (log 63) and the _Quality_ pill (log 70) are gone. The **Genre dropdown**'s rows,
counted in the current tab's titles:

| Row                                          | Count           | Checked when                                              |
| -------------------------------------------- | --------------- | --------------------------------------------------------- |
| _All Genres_                                 | the tab's total | no genre chosen, and the tab's **Row view** is _By genre_ |
| _All movies_ (Movies), _All series_ (Series) | the tab's total | no genre chosen, and the tab's Row view is _All_          |
| each genre, busiest first, A to Z on a tie   | its count       | that genre is chosen                                      |

The first two are the **View rows**: one clears the genre and sets the tab's Row view
(_All Genres_ is _By genre_, the _All_ row is _All_), shown at once, no snackbar, kept
across relaunches and never in the URL. A genre narrows to that genre alone and leaves the
Row view as it was. The pill keeps its caption _Genre_ and reads the checked row's label.
A fresh household reads _All Genres_ on Movies and _All series_ on Series. In the app the
pill draws nothing until the settings read lands.

The **Rating pill** (log 83) picks a **Rating band**, strongest first under _All ratings_:
`5`, `4+`, `3+`, `2+`, `1+`, `0+` by default (`3+` is 3.0 to 3.9 stars, `5` exactly 5.0);
under **Half-star bands** `5`, `4.5`, `4`, `3.5` … `0.5`, `0`, each half a star wide (`2.5`
is 2.5 to 2.9 stars), no trailing `.0` and no `+`. No row carries a count. **Unrated**
titles are in no band. The pill draws its star, then the picked chip's label (`★ 3+`,
`★ 2.5`, `★ 5`, `★ All ratings`), the star always the `StarIcon`, never a `★` glyph; its caption, hidden on screen, is
_Rating_, so it is named `Rating: 3+`. A band held across a flip of the switch still filters
and names itself on the pill, and the dropdown marks no row. The URL carries the band in
**Points**: `?rating=6-8`, `?rating=5-6`, `?rating=10` for `5`. In the app the pill draws
nothing until the switch's read lands.

### Modal — `mol.Modal.dc.html` (pattern)

Target: `components/Modal/` · scrim + centered card + title/subtitle/icon/close. In the
prototype the Export dialog uses this shell directly (see ExportModal). Props:
`open`, `title`, `subtitle`, `icon`, `onClose`, and a body slot (`children`).

`locked` (boolean, false; log 53): the **Locked** modal. Escape and the scrim ask nothing
and the ✕ is not drawn. Only the Delete dialogs and the Reset dialog set it, from the
confirm press (in `waiting` too, with _Cancel_ disabled) until the action settles. The
Clear and Export dialogs stay live while they work.

`loader` (string, absent; log 71): the **Dialog loader**'s label. Given, the card is
`aria-busy` and takes focus (its focused button is now hidden), its idle face, header and ✕
included, stays laid out but `visibility: hidden` and out of the accessible tree, and
`DialogLoader` is drawn over it, so the card keeps its size. The card is never remounted as
`loader` comes and goes. Absent, `Modal` is as before. The four dialogs set it once
**Shown**, beside `locked`.

`size` (log 89) replaces the `wide` boolean: `'narrow'` 440px, `'default'` 520px, `'wide'`
640px and `'picker'`, 640px (`--modal-w`, step 76) by `min(620px, 100%)`, a height that never changes with its
content. `role` is `'dialog'` by default, or `'alertdialog'`; `initialFocus` takes a ref for
the control focused on open, in place of the card.

**Motion** (step 75): the scrim fades in on `ffFade` and the card rises on `ffPop`; closed, both
fade back out as a picture (§2a), holding all the modal drew: its words, size and face, not its
children alone. Every dialog gets this by being a `Modal`. The Clear, Delete title and Add titles
dialogs, mounted as they open before, take `open`.

### DialogLoader: from `handoff-loading-states/` (log 53, amended by log 71)

Target: `components/DialogLoader/` · the **Dialog loader**: `{ label: string }`, the layer a
`Modal` given a `loader` draws over its hidden idle face: `inset: 0`, the 64px `LogoLoader`
and its label centred on `surface2`, with no `Modal` of its own, fading in on `ffFade` at `--dur-base`. Once **Shown**, the three
Delete dialogs (through `DeleteTitleBody`) set it as _Deleting “Coco”_ and the Reset dialog as
_Erasing everything_, on their own card, which keeps its size. No step detail (the handoff's
_Removing files from disk_ is not drawn: a Delete is one request and keeps every original)
and no determinate mode. No Cancel and no Close: a failed Delete shows the idle face again in
the same card with _Couldn’t delete “Coco”. Try again._ above the buttons, in the Reset
dialog's refusal style; a refused Reset keeps its own refusal sentence. A Delete or Reset that
lands ends as it did before (its snackbar, leaving or reload), after the hold.

### BusyOverlay: from `handoff-loading-states/` (log 71)

Target: `components/BusyOverlay/` · the **Busy overlay**: `{ label: string }`, the face a
**Busy row** draws once **Shown**, last in its root, which is `position: relative`
(`styles/busyRow.ts`). An absolute `inset: 0` layer, `border-radius: inherit`, on
`rgba(20, 17, 13, 0.55)` under `backdrop-filter: blur(4px)`, `cursor: progress`, fading in on
`ffFade` at `--dur-base`, the 18px `inline` `LogoLoader` and its label centred on it. The row under it
is laid out as at `idle`, its status slot (dot, line or caption) kept, so nothing moves. The
Decision row, the review's Problem row, the Folder row and the Season choice draw it. Exported
from the `components` barrel; it adds no control and takes no focus, and sits inside the
row's `inert` root, so its `status` is out of the accessible tree while the root says
`aria-busy`.

### Fab — `mol.Fab.dc.html`

Target: `components/Fab/` · reusable floating action button — fixed bottom-right, circular,
accent, elevated. Hover swells it to `scale(1.05)` and never raises it (§2a). Props: `icon` (`'arrow-up' | 'plus'`), `label` (a11y), `size` (52),
`onClick`. **Presentational** — it does not own visibility; the page mounts it
conditionally. In the prototype, `page.LibraryPage` shows it once its scroll body passes
~420px and calls `scrollTo({top:0, behavior:'smooth'})` on click (back-to-top). Note: keep
it transition/animation-free on mount — driving an opacity/transform entrance from a
prop-fed inline style is unreliable across re-renders; mount/unmount it instead.

### ExpandableText — `mol.ExpandableText.dc.html`

Target: `components/ExpandableText/` · long-form copy that clamps to N lines with a
**"Read more" / "Show less"** toggle. Props: `text`, `lines` (4), `fontSize` (17),
`maxWidth` (560). Owns local state (`expanded`, `overflowing`). On mount + resize it
measures `scrollHeight > clientHeight` while clamped and **only renders the toggle when the
text actually overflows** — short copy shows no button. Clamp via `-webkit-line-clamp`
(cuts at a line boundary with ellipsis). Used for the MoviePage synopsis; reuse for any
variable-length copy. In code, `useState` + a `ResizeObserver`/`useLayoutEffect` measure.

### Snackbar — `mol.Snackbar.dc.html`

Target: `components/Snackbar/` · transient bottom-right notification, **4 semantic
variants** (`info` `success` `warning` `error`) mapped to status tokens
(`--color-info/success/warning/danger`). Props: `variant`, `title` (optional bold line),
`message`, `actionLabel` + `onAction` (optional button), `dismissible` + `onDismiss`.
Presentational — colored left bar + icon per variant, optional action, ✕ dismiss; enters
via `ffSnackIn` at `--dur-slow` and leaves on `ffSnackOut` (§2a), marked `leaving` by its container: a
leaving one ignores a second dismissal and its action can't be pressed. **The stack/queue/auto-dismiss timers live in the container**
(`pushSnack`/`dismissSnack`), which renders a `column-reverse` stack above all routes. In
code this becomes a `SnackbarProvider` + `useSnackbar()` context. Convention: actionable
snackbars (info + Update button) **persist** until actioned/dismissed; confirmations
(success) **auto-dismiss at 5s**. A caller may take its own notice off with `dismiss`:
Continue edit's _Undo_ goes after 7s and with its screen (log 87), and so does a mark's, one
at a time: any new mark on the page takes it off (log 88). Used by the software-update flow (Settings → About);
reuse for any app-level feedback.

### LogConsole — `mol.LogConsole.dc.html`

Target: `components/LogConsole/` · auto-scrolling, color-coded activity log for long-running
tasks (installer-style). Props: `lines` (array of `string` or `{ text, kind }`, `kind` ∈
`info`/`scan`/`path`/`success`/`warning`/`error` → token color), `maxHeight` (200).
Monospace, dark terminal background, **auto-follows to the newest line** on update
(`componentDidUpdate` → `scrollTop = scrollHeight`); the parent caps the buffer (~80 lines).
Used by **Fetch details**' running step; a sync and an import draw none (step 76, log 94 Q14). In code, a `ResizeObserver`/`useEffect` keeps it pinned to the bottom.

### SeasonCard — `mol.SeasonCard.dc.html`

Target: `components/SeasonCard/` · 2:3 season tile for the series page. Composes StatusBadge
(season fully watched) + ProgressBar (partially watched).
Props: `season { number, label?, episodeCount, watchedCount, g1, g2, posterUrl? }`, `onOpen`.
Sub-label switches between "8 episodes" and "3 of 8 watched". Its hover is a Card's without the
zoom (§2a): its art is the frame's own background.
`posterUrl` (`string | null`, absent as `null`) is the **Season poster** — the season's own
art a Sync fetched from TMDB. It is a layer over the `g1`/`g2` gradient (`center`, `cover`),
never in place of it, so an image that fails to load shows the gradient. The `S02` numeral and
its text shadow, the badge, the bar, the caption and the watched line draw over either,
unchanged. With no `posterUrl` the tile is the gradient alone: the card is not a Poster
surface, so never the series poster and never the Wordmark. `page.SeriesPage`'s sample shows
both — _Harbor & Vine_'s Season 1 with art, its Seasons 2 and 3 without.

### EpisodeRow — `mol.EpisodeRow.dc.html`

Target: `components/EpisodeRow/` · one row in a season's episode list: 16:9 thumbnail (hover
play affordance + resume ProgressBar), `S02E04` + title, air date, resume label, and a
`WatchedButton`, then the ⋯ of its **Episode menu**, 4px apart (log 88; the square checkbox is
gone). Props: `episode { season, number, title, airDate, status, progress, resumeLabel?, g1,
g2 }`, `menuItems { label, onSelect }[]`, `onOpen`, `onToggleWatched`. `status` is a
`WatchStatus`, given and never worked out from the percent: the prototype's `watched` flag
and its own sum are its shortcut only.
The ⋯ is an `IconButton` at 36px with `MoreIcon`, on every row, named _More for S02E04_ with
the tooltip _More for this episode_, and the `surface` fill while its menu is open. The menu
is a `styled(Menu)`, 300px and right-aligned, one `MenuItem` for each of `menuItems`; the
feature decides them: _Mark as watched_ or _Mark as unwatched_, _Mark everything up to here
as watched_, and, in progress only, _Start over (clear progress)_. `Menu` owns whether it is
open; the prototype's `menuOpen`, `onToggleMenu` and `onCloseMenu` are not props. A **Row card**
(§2a): hovered, its shadow deepens and its edge lights, and it never moves. It stands above its
neighbours until the menu's panel is gone.
One wrapper round the two buttons and the menu stops clicks and the activation keys: the row
opens the episode, they only mark it.

### WatchedButton: `mol.WatchedButton.dc.html`

Target: `components/WatchedButton/` · the round 36px button on an Episode row that says how
far the episode was watched and flips the mark in one press (log 88). A `styled(IconButton)`.
Three faces: **unwatched**, a 2px `text-faint` ring on nothing; **in progress**, a
`conic-gradient` of `accent` over `border`, filled clockwise to `percent`, with a `surface`
disc 3px in; **watched**, an `accent` disc with `CheckIcon` at 18, stroke 2.6, in `#1a1109`.
Hover tints the ring and its ink `accent`, and brightens the disc; no growth. Press
`scale(.92)`, the 3px focus ring. A toggle: `aria-pressed` when watched, and the name
_Watched · S02E04_ in every state. The tooltip says the state and the press: _Mark as
watched_; _In progress, click to mark watched_; _Watched, click to mark unwatched_.
Props: `status` (a `WatchStatus`; the prototype's `state: 'progress'` is `'in-progress'`),
`percent` (0 to 100), `rowLabel`, `onToggle`.

### RatingPicker — `mol.RatingPicker.dc.html`

Target: `components/RatingPicker/` · **interactive** half-star input (local hover state).
Ten **Half-star segments**, each a whole point (10%); a click sets the household's **Rating**,
a click on the held one clears it (`null`). Each star is a 30px `StarIcon` (§3a, log 83)
filled `starFill`, the one rule StarRating draws by; a star's two segments are the two halves
of its box, which are the two halves of the star you see. A segment's spoken name stays in
stars: _Rate ½ a star_, _Rate 3½ stars_, _Rate 1 star_.
The label prints the **Score label** out of ten: `7.0 / 10`, _Not rated_ when **Unrated**.
Unrated with a `placeholder` (TMDB's score, unrounded), the stars fill to it exactly and the
label reads `7.4 / 10 TMDB`; a hover previews the household's click instead.
Props: `value` (0–100 \| null), `placeholder` (0–100 \| null), `placeholderTag` (`TMDB`),
`onChange(percent | null)`.

### SubtitleRow — `mol.SubtitleRow.dc.html`

Target: `components/SubtitleRow/` · filename + language dropdown (local open state) + remove.
Props: `filename`, `lang`, `langOptions`, `onLangChange(lang)`, `onRemove`.

### FileField — `mol.FileField.dc.html`

Target: `components/FileField/` · labelled file slot: filled row (icon + name + remove) or
dashed "choose" button.
`truncateStart` (the Movie form's Show folder row) ellipsises the name from its start, so its
last segment always shows, and carries the whole name as the row's `title`.
Props: `label`, `filename`, `chooseLabel`, `icon` (`'video'|'poster'|'file'`), `truncateStart?`, `onPick`, `onRemove`.

### PillTabs — `mol.PillTabs.dc.html`

Target: `components/PillTabs/` · the pill track: two or more `aria-pressed` buttons in a
labelled `group` — the surface fill, the soft border, pill corners, 4px in and between;
each tab 38px tall, 20px either side, the sans at 15px; the pressed one the accent in the
near-black ink at 700, the rest transparent in the faint ink at 500. A **Control** (§2a).
Extracted from `page.LibraryPage`'s Movies / Series track, which now imports it; the
**Movie form**'s **Kind tabs** are its second use. Presentational — no URL: the caller
decides what a press writes.
A tab never wraps its label (`white-space: nowrap`); a caller whose track can outgrow its
column — the **Kind filter** with every kind held — sets it in a sideways-scrolling wrapper.
Props: `label`, `options: { value, label }[]`, `value`, `onChange(value)`.

### EpisodeFileRow — `mol.EpisodeFileRow.dc.html`

Target: `components/EpisodeFileRow/` · one episode file on the series Files card, in the
FileField's filled-row furniture: an `S` number field (digits, at most 2), an `E` number
field (digits, at most 3), the episode title field (placeholder _Untitled episode_) and the
✕; under them the mono line, then a children slot for the row's SubtitleRows and its
_＋ Add subtitle_ picker. A row the **Save gate** refuses says why: the refused number
field's border in `danger` (`aria-invalid`), and one 13px `danger` line under the controls —
_Give this episode a season and an episode number._, _Another file is also S01E03._ or _The
series already has S01E03._ Presentational, like SubtitleRow: the caller decides the refusal.
The mono line is the caller's `filename`: a row a **Show folder pick** placed shows its path
inside the show (`Seizoen 2/Aflevering 1.mp4`), a hand-picked file its name (log 51 Q12).
Props: `filename`, `season`, `number`, `title`, `seasonRefused`, `numberRefused`, `refusal`
(string | null), `onSeasonChange(season)`, `onNumberChange(number)`, `onTitleChange(title)`,
`onRemove`, `children`.

### BackButton: `mol.BackButton.dc.html`

Target: `components/BackButton/` (built) · one 44px glass circle pinned to the window,
`--space-4` down and `--space-6` in, on every screen but the player. Drawn beside the heading
row, never in it. The ⋯ menu sits opposite, at the same inset. `PageHeader` draws it for the
column screens. Props: `onClick`, `label?` (_Back_).

### FolderRow — `mol.FolderRow.dc.html`

Target: `features/library-sync/FolderRow/` · one **Linked folder** in Settings' Linked folders
card (step 76, log 94): the 40px accent tile with the folder glyph, the path in mono, then the
line, 13px sans:

| Folder                       | Line                                               | Colour      |
| ---------------------------- | -------------------------------------------------- | ----------- |
| Being read by a run          | a 12px spinner and _Checking…_; wins over the rest | `textDim`   |
| Unreachable, synced or not   | _Can't be reached right now_                       | `danger`    |
| Synced                       | _214 titles_, _1 title_                            | `textFaint` |
| Never synced, no titles      | _Not synced yet_                                   | `textFaint` |
| Never synced, holding titles | _12 titles · not synced yet_                       | `textFaint` |

A folder with **Left-out videos** draws a second line, 13px faint: _3 videos left out_ with
_Bring back_ beside it, a text button that forgets them, so the next sync adds them. Last the 32px
✕, labelled _Remove `<path>`_. While the folder is being read, both are inert.

A **refused removal** is the row's: its border turns `danger` and one 13px `danger` sentence
stands under it, `role="alert"`: _12 titles play from this folder. Delete them first, then remove
the folder._ (_1 title plays from this folder. Delete it first, …_), or _A sync is running. Remove
the folder when it finishes._ Under reduced motion the spinner stops and the word carries it.
Props: `path`, `titleCount`, `reachable`, `scanned`, `busy`, `leftOut`, `refusal`, `onBringBack`,
`onRemove`.

### VideoRefusal: `mol.VideoRefusal.dc.html`

Target: `features/movie-form/VideoRefusal/` · the notice under a video field whose pick lies in
no **Linked folder** (step 76, log 94): `role="alert"`, a `danger` border over an 8% `danger`
fill, 10px radius. _That video isn't in a linked folder._ (13px 600 `danger`), then _FamilyFlix
plays videos from where they are, so a new video has to be inside a folder you have linked._ and
the text button _Link a folder in Settings_, onto `/settings?add=folder`. The pick is not taken and
the field stays as it was. The form draws it under _Video_ and under _＋ Add episode files_, where
the episodes picked from inside a linked folder are still taken. The next pick, or a Remove, clears
it. Props: `onOpenSettings`.

### ChoiceCard: drawn inline in `feat.ExportModal`

Target: `components/ChoiceCard/` (a molecule, graduated on its third caller) · one card of a pair chosen between, renamed
from `FormatCard` on its second caller, its pixels unchanged: a `role="radio"` button, flex
1, 14px 16px padding, 12px radius; the label 16px 600 in the text ink with the 18px dot at
the row's end, and its line 12.5px faint under it. Chosen, the card takes `--color-accent-soft`
over an `--color-accent-line` border and the dot fills with the accent, inset 3px. The pair
sits 10px apart in a `radiogroup`, which the caller labels. Presentational: the press is
handed back. The Export dialog's Format cards (_CSV_ / _Excel_) are its first caller and
are its one caller since the **Import mode** went (step 76). `disabled` draws a card that
can't be chosen — `not-allowed`, at 0.55 opacity, its line still drawn — and a press on it
hands back nothing.
Props: `label`, `line`, `checked`, `onSelect`, `disabled?`.

### ImportModeChoice: retired (step 76)

Videos are only ever linked, so there is no Link or Copy to choose (log 94 Q25).

### FieldDiff — `mol.FieldDiff.dc.html`

Target: `components/FieldDiff/` · the field-by-field diff, graduated from
`features/enrichment/` on its second caller (the `CreditsRow` / `CornerMenu` precedent). It
is drawn exactly as the Sync's `conflict` face was. A frame with the `--color-border-soft`
hairline and `--radius-md`. In it, one line per row: the 118px label cell (13px 600 faint on
`--color-bg-2`), then two side buttons. The left side is captioned _Yours_, the right side
`theirsLabel` (11px 700 uppercase faint, then the 13px value). The chosen side is drawn in
`--color-accent-soft` with an inset `--color-accent-line` ring and `aria-pressed`. The theirs
side is chosen on every row until a press says otherwise. Under the frame, _Apply choices_
(`primary`) and _Keep all mine_ (`secondary`). It is generic and presentational: it holds the
choices and reports every row's, default included, and writes nothing. Each caller maps its
own wire type onto it. The Sync's `DecisionRow` draws it as _Yours | TMDB_ and maps `'theirs'`
back to `'tmdb'`. The import's `ProblemRow` draws it as _Yours | Spreadsheet_ and maps
`'theirs'` to `'sheet'`.
Props: `rows: { key: K; label: string; mine: string; theirs: string }[]`, `theirsLabel`,
`onApply(choices: Record<K, 'mine' | 'theirs'>)`, `onKeepAll`.

### EnrichCheckCard: retired (step 76)

A sync always fetches details for the titles it added, and an import never does, so nothing asks
(log 94 Q7, Q25). `mol.EnrichCheckCard.dc.html` stays only because the form's dormant add-only
markup imports it; build nothing from it.

### Accordion — `mol.Accordion.dc.html`

Target: `components/Accordion/` · a header over a body (design log 42 Q12), on the
Problem row's card: `--color-surface`, the `--color-border-soft` hairline, `--radius-md`.
The header row is the toggle — one `button`, 16px in, holding the 16px faint chevron (right
while closed, turned 90° down while open at `--dur-base`), the label (16px 600, ellipsed),
the caller's `marks` 6px apart, and the `count` as the faint pill (11px 700 on
`--color-surface-3`) — then the caller's `actions` beside the button, never inside it, so a
button never nests in a button. The button carries `aria-expanded` and `aria-controls`; the
body is a labelled `region` under it, 16px in and 44px from the left so its rows sit under
the label, its children 10px apart, and **unmounted while closed**. A **Control** (§2a): the
toggle's fill shifts to `--color-surface-2` on hover, darkens to `--color-surface-3` and
settles to `scale(.98)` in 60ms on press, and takes the 3px focus ring on keyboard focus — no
shadow, no lift, `controlStates(press)`. Controlled, `PillTabs`' and `Toggle`'s rule: it
holds no open state. Domain-free: it knows no Problem — the **Review group** is its first
caller, drawing each kind's 8px dot as `marks` and _Skip all_ as `actions`. `marks` is the
one prop beyond log 42 Q12's interface: the log puts each kind's dot in the label line, and
a `label: string` cannot carry one. Not `<details>`: the Kind filter and a bulk press drive
the open state.
Props: `label: string`, `count: number`, `expanded: boolean`, `onToggle()`, `marks?: ReactNode`,
`actions?: ReactNode`, `children: ReactNode`.

### DetailBackdrop — drawn inline in `page.MoviePage` and `page.SeriesPage`

Target: `components/DetailBackdrop/` · the **Detail backdrop**, the one art layer both detail
pages draw. No `mol.*` file of its own (`CreditsRow`'s precedent): both page prototypes draw
it inline, identically. The root is `aria-hidden`, `position: sticky; top: 0; height: 100vh;
margin-bottom: -100vh` — pinned to the top of the page's scroller while the content scrolls
over it; the `100vh` is coupled to the scroller's own height. Inside, the backdrop over its
**Gradient fallback**, then the **Backdrop veil**: a 180° gradient — `rgba(20,17,13,.65)` 0%,
`.85` 50%, `--color-bg` 100% — over `--color-accent-soft`. No motion but the Backdrop clip's; no blur.
Props: `url` (string | null), `g1`, `g2`, `clipUrl?` (string | null).

**The clip layer** (step 74, log 92, **Moving backdrop**; its playback step 75, log 93): with a
`clipUrl`, the title's **Backdrop clip** between the art and the veil: a plain `<video muted autoPlay
playsInline>` with **no `loop`**, `position: absolute; inset: 0; object-fit: cover`, unseen until it
is `playing`, then fading in over the still with `--dur-reveal` `--ease-out`. The still stays under it
and the veil is unchanged; with no **Backdrop** it plays over the Gradient fallback; a clip that will
not play is never seen. `useBackdropClip` decides the url: `null` while the switch is off or
unread, for the first 1.5 seconds of the page, and always under reduced motion, where there is
no clip at all rather than a shorter fade. The Season and Playlist pages pass none and stay
still.

- **It plays twice, then settles.** The first end plays it again; the second fades it out to the
  still over 1.6s `--ease-in-out`, ended and decoding nothing. Settled, it stays so until the page
  is opened again. The file's last second fades into its first (log 92), so the turn between the
  two plays is no cut.
- **It pauses while it isn't seen**: the window hidden, or less than 15% of the page's first
  screenful in view. Paused, it holds its frame and goes on from there; a pause is no play. One that
  comes due out of sight waits, unseen, until it is seen.
- **What is watched is a marker**, one viewport tall at the top of the page and beside the pinned
  layer, never inside it: the backdrop is sticky and never leaves the view. Drawn only with a clip,
  it takes no space and no press.
- `useClipPlayback` counts the plays and decides the pauses; `DetailBackdrop` draws its answer.

The prototype draws a drifting light in the clip's place, having no video to play: 21.6s with the
same reveal, two plays, pauses and settle.

**Drawn once decoded** (step 54, log 72): the page hands it only what `useDecodedArt`
answers, so `url` is `null` (the Gradient fallback alone) until the backdrop is fetched and
decoded, then the whole backdrop at once: never painted in bands, and no fade. A backdrop
already warm (`warmArt`, from the card's `onWarm`) is in the first paint; one that fails to
decode leaves the gradient alone. `DetailBackdrop` itself draws whatever `url` it is given.

### Menu — drawn inline in `page.MoviePage`, `page.SeriesPage` and `page.ManageLibraryPage`

Target: `components/Menu/` · the dropdown both ⋯ menus and the Title row's two menus open:
a trigger the caller draws, a panel of `MenuItem`s, Escape and an outside press closing it.
That Escape does nothing else, so a menu in a `Modal` shuts alone and the next one closes the
dialog. The panel opens on `ffMenu` at `--dur-fast` and leaves on `ffMenuOut` (§2a); whatever
stands above its surroundings for an open menu stays there until the panel is gone.
A `MenuItem` takes `glyph`, `danger` (the **Danger row**), `hint` — a second 13px line in
`--color-text-faint` under the label, the row's accessible description — and `disabled`,
drawn at reduced ink and `aria-disabled` rather than `disabled`, so it stays in the tab order
and a press does nothing (the Title row's _Clear details_ at `none`). `MenuDivider` is the
hairline between groups, the Title row's above _Delete…_. Props: `trigger`, `children`;
`MenuItem` `{ glyph?, danger?, hint?, disabled?, onSelect, children }`.

**`mol.ActionMenu.dc.html` is this component** (log 88), not a second one: the same panel,
drawn as a file for the Episode row's ⋯, the Season page's **Watched ▾** and the Series
page's check. Its `open` and `onClose` are `Menu`'s own. Its click-away layer is
`shieldsPage`, off by default: the outside press that closes the menu does nothing else, so a
stray one plays no episode; only another menu's trigger is let through, and opens. Its
`items` are `MenuItem`s, and `tone: 'danger'` is the **Danger row**, with the tint every
other one has. `Menu` gains `align`, `'right'` by default or `'left'`; the width (300px
on a row, 240px on the pages) and the 6px gap are the caller's `styled(Menu)`.

`MenuItem` gains **`checked`** (log 89): given, true or false, the row is a
`menuitemcheckbox`, and when true ends in an `accent` `CheckIcon` at 16. The prototype's
`checkable` is `checked` being given at all, and its `divider` is `MenuDivider`.

**`MenuHeading`** (log 91) names the rows under it, _Season 2_ in the **Player list**: a
`separator` named by its words, in the **Group heading** face (12px, 700, `.9px` tracking,
uppercase, `--color-text-faint`) at `12px 12px 6px`. The arrow keys, Home and End walk past
it as they do `MenuDivider`. Not sticky: it would cover the focused row. Props: `children`,
a string. Drawn inline in `feat.PlayerControls`.

### CircleToggle: drawn inline in `page.MoviePage` and `page.SeriesPage`

Target: `components/CircleToggle/` · the 58px round buttons beside a detail page's Play: the
check and the heart. On, it wears the `accent-soft` wash, an `accent-line` border and
`accent` ink. A toggle: `aria-pressed`, and one string for its name and its tooltip.
As a menu's trigger (the Series page's check, log 88) it passes `ref`, `aria-haspopup` and
`aria-expanded` through and drops `aria-pressed`: it opens, it doesn't toggle. The wash still
marks a fully watched show.

### CornerMenu — drawn inline in `page.MoviePage` and `page.SeriesPage`

Target: `components/CornerMenu/` · the ⋯ menu's furniture, the same on both detail pages.
No `mol.*` file of its own (`DetailBackdrop`'s precedent): both page prototypes draw it
inline, identically. `mol.Menu` in a fixed slot — `top: var(--space-4); right: var(--space-6);
z-index: 30`, opposite the **Back button** and on its line — opened by a 44px translucent ⋯ (`rgba(20,17,13,.6)`, a 10px blur,
the `--color-border` hairline, `--color-text-dim` ink; on hover `--color-text` on
`--color-surface-2`, no scale) named _More options_, its glyph `MoreIcon` at 20.
Presentational: it knows no route and no dialog. Its rows are the caller's — `EditMenu`'s
and `SeriesEditMenu`'s, which stay feature units because each navigates and owns a feature's
dialog. Props: `children` (the `MenuItem`s).

---

## 5. Features (organisms) → `src/features/`

> Status: **all 7 features are extracted and wired** as `feat.*.dc.html` files. Each
> receives a single typed model object from the container and composes the molecules above
> (App → feature → molecule → primitive — proven 4 levels deep). The container builds the
> model object in `renderVals()` and mounts the feature via `<dc-import>`.
>
> **Molecule wiring:** all 8 molecules are mounted in the live app — PosterCard (3 grids,
> via GenreRow + LibraryGrid), ContinueCard (resume row), SearchBar + FilterDropdown ×3
> (header), RatingPicker + FileField ×2 + SubtitleRow (inside MovieForm).

| Feature                              | Target                                       | Composes                                                                                                                        | Model (props)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **LibraryHeader**                    | `features/library/LibraryHeader`             | SearchBar, FilterDropdown ×3, IconButton (gear menu)                                                                            | `{ search, onSearch, genre/sort/rating filter models, onAdd, onImport, onExport }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **CardCarousel**                     | `features/library/CardCarousel`              | PosterCard / ContinueCard                                                                                                       | `{ items, variant: 'poster' \| 'continue' }` — horizontal scroller with **paged left/right arrow buttons**. Arrows auto-hide at the start/end and when the row doesn't overflow; mouse/trackpad scroll still works. **Room for a grown card** (step 75): the scroller takes 24px above and 72px below for a card at `1.035` and its shadow, and gives back all but the 4px and 24px it had with negative margins, so no row, arrow or heading moves; the added room takes no press (`pointer-events: none` on the scroller, `auto` on its items). Its own scrollbar would sit at the foot of that room, over the next heading, so none is drawn, and the 10px it took stay when the row overflows. Rows are capped (15 cards) by the container, with "View all" → GenrePage for the full set. Used by GenreRow, Favorites, and Continue rows. The `continue` variant also takes `editing`, passed to each ContinueCard, and an `onRemove` per item (the prototype's `remove`); after a removal it moves the focus to the next card's _Remove_, or the previous one's when the last card went (log 87).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **GenreRow**                         | `features/library/GenreRow`                  | CardCarousel (poster)                                                                                                           | `{ name, count, movies: PosterCardMovie[] (≤15), onOpenAll, onOpenMovie, onToggleFav }`: title + "View all {count}" header above a CardCarousel. Also draws the **Other row**: the same row named _Other movies_, holding the films with no genre                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **MovieRows**                        | `features/library/home/MovieRows`            | GenreRow ×n, GenreRow (the Other row)                                                                                           | `{ rows: HomeRow[], other: HomeRow \| null }`: the Movies home's genre rows, then the **Other row** last, titled _Other movies_, every film with no genre capped at 15. Its _View all_ opens the Genre page's `other` mode at `/genre-less`. A search, the rating filter and the sort narrow it; when no film lacks a genre, `other` is `null` and the row isn't drawn                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **MovieGrid**                        | `features/library/home/MovieGrid`            | ContinueRow, FavoritesRow, LibraryGrid                                                                                          | Movies under **All**, the Series tab's _All series_ in movies: the Continue row, the **Favorites row** of the grid's hearted films (its order, at most 15), the heading _All movies_ (24px serif), the count line `N movies` / `1 movie` (15px faint), then the uncapped Library grid of every film the **Library query** keeps, genre-less ones included. Loading draws a grid of skeleton cards; the empty, miss and failure faces are the Movies tab's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **SeriesRows**                       | `features/library/series/SeriesRows`         | ContinueRow (episodes), FavoritesRow, GenreRow ×n, GenreRow (the Other series row)                                              | Series under **By genre**, the Movies tab's rows in series: the episode Continue row, the Favorites row (hearted series, at most 15), a Genre row per populated series genre (busiest first, 15 cards, _View all {count}_ with the true count, opening `/genre/{name}?tab=series`), then the **Other series row** last, titled _Other series_, opening `/genre-less?tab=series`. With no genre-less series the Other row isn't drawn. Its faces are the Series tab's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **LibraryGrid**                      | `features/library/LibraryGrid`               | PosterCard                                                                                                                      | `{ movies, onOpenMovie, onToggleFav }` (genre page grid, full set)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **MovieForm**                        | `features/movie-form/MovieForm`              | PillTabs (Kind), TextField, Textarea, Chip, RatingPicker, FileField ×3, SubtitleRow ×n, EpisodeFileRow ×n, VideoRefusal, Button | Four jobs since step 76 (log 94 Q25), at `/edit`: the two edits and the two Resolves. There is no add, so no Kind tabs, no Show folder pick, no Link or copy and no _Add and sync_; the prototype still holds their markup, undrawn and not to be built. A replacement video comes from inside a **Linked folder**, by its path; any other is refused under its field (**VideoRefusal**). In a browser the slot shows what it holds and no picker. **Backdrop** (log 76): both kinds' Files card draws a `FileField` labelled _Backdrop_, _Choose backdrop image_ empty, the `poster` icon, directly under Poster (on the series kind above _Season posters_), with nothing between them but the card's `gap: 14px`; filled, the file's name and ✕, as Poster. On the add, the edit and a Resolve (#725), a Resolve's prefilled with its found backdrop. `{ kind, videoRefused, episodeRefused, onOpenSettings, title, year, director, cast, description, genres[], rating, video, poster, backdrop, subtitles[], episodes[], canSave, + onChange handlers, onSave, onCancel }`; see _The Movie form's two kinds_ below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **PlayerControls**                   | `features/player/PlayerControls`             | ProgressBar (scrubber), IconButton                                                                                              | `{ playing, currentTime, duration, volume, muted, subsOn, hasSubtitlePicker, hasEpisodeSkip, playerList, controlsVisible, notice, + handlers }`. **Episode skip** (log 86): with `hasEpisodeSkip`, an episode's row alone, _Previous episode_ and _Next episode_ stand after _Forward 10s_ and before the volume, 44px buttons with 22px `PreviousIcon` / `NextIcon`, label and tooltip alike. A `null` `onPreviousEpisode` / `onNextEpisode` (the show's first or last episode, or a read not landed) draws its button **disabled, not absent**, at `IconButton`'s own `opacity: .5`: the pair changes from one press to the next, so an absent Previous on S01E01 would slide in under the pointer after the first Next, where CC and the Audio picker are absent for a whole film. A movie's row draws neither. **In a playlist** (log 89) any title's row draws the pair, a movie's too, named _Previous in playlist_ and _Next in playlist_ and fed by the **Playlist queue**; without **Loop** they are disabled at its ends, with it they wrap, and both are disabled until it lands. The **Up next** card is fed the same way. A 24px chip before the title, `PlaylistIcon` at 14 and _Friday family night · 3 of 9_, says where the playlist is (`playlistLabel`). **Player list** (log 91): directly before _Fullscreen_, after the Audio picker and the CC pill, drawn exactly when the pair is, a 44px button with a 22px `ListIcon`, label and tooltip _Episodes_ in a show and _Playlist_ in a playlist. It opens a `Menu` upward from its right edge, 420px wide and up to `min(60vh, 480px)` tall, then scrolling: every episode of the show in series order under a `MenuHeading` per season, or the **Playlist queue** in playing order with no headings. A row is one ellipsised line, what the title line will say (_S01E04 · The Auction_ in a show, _Harbor & Vine · S01E04 · The Auction_ or _Heat_ in a playlist); no Stills, no watch marks. The title playing is marked (`selected`) and the menu opens on it; choosing it only shuts the menu, and choosing another plays it as the pair does. Disabled, not absent, until the list lands, when its read failed, and with fewer than two titles. While open it holds the chrome up. It has no key of its own. The bottom bar stands above the **Up next** card while any of its three menus is open, and under it otherwise. The CC pill has two faces, lit while subtitles show: with one subtitle file the on/off toggle; with `hasSubtitlePicker` (two or more) the **Subtitle picker**, whose menu opens upward in the Audio picker's panel listing _Off_ then each file in track order by its language, ` · Track N` after a shared one (_English · Track 1_, _English · Track 2_), the showing one or _Off_ marked; a pick switches and shuts, Escape or a press outside shuts unchanged, and while open it holds the chrome up. Without subtitles the pill is not drawn. Every notice in the one 96px circle: the play triangle, the buffering ring under _Getting this film ready…_, and the crossed circle over a serif title and its line for the four unavailable kinds — `missing-file` (_This film’s file is missing_), `cannot-play` (_This film can’t be played_), `could-not-start` (_This film could not be started_) and `unreachable`, a Linked video whose Library folder does not read: **Can’t reach this film’s folder** — _It plays from one of your library folders, which can’t be reached right now — most likely a drive that isn’t plugged in._ The words are `FamilyFlix.dc.html`'s `noticeCopy`. No notice carries a way out; the chrome holds Back on screen while one shows |
| **ImportFlow**                       | `features/import-backup/ImportFlow`          | PageHeader, TextField (mono, sheet glyph), Button ×3                                                                            | _Import from spreadsheet_, setup only (step 76): the _Spreadsheet_ field with _Choose file…_, one line under it (or the refusal, `danger`, the border with it), and _Start import_, which opens **SyncRun** on its spreadsheet face. With no linked folder a card says _Link a folder first_, with _Add a folder_, and Start is inert. The folder list, the mode, the TMDB box, `FolderShapes`, the running step, the log and the review went. See §5c. `{ noFolders, sheetPath, refusal, + handlers }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **BackupModal** (`feat.ExportModal`) | `features/import-backup/BackupModal`         | Modal, ChoiceCard ×2, TextField (mono, folder glyph), Toggle ×2, Button                                                         | the dialog **Back up library** (the Export dialog until step 76, log 94 Q11; `--modal-w`): the heading _Back up library_, _What to back up_, then Format, _Save to_ (mono field, folder glyph, _Browse…_ only when the folder bridge exists, a destination refusal as one 13px `danger` line under it, the typed path kept), _Folder name_ (the heading with `N titles` / `1 title` in accent at its row's right end, absent until the summary lands; a mono field with the folder glyph, prefilled with the **Export name** and never overwritten once edited; a name refusal as one 13px `danger` line under it, the typed name kept), _Include_ (Images on, Subtitles off, each a Toggle row over its line: _Posters, backdrops, season posters and stills, in each title folder's Images, as your library folders hold them._ / _Every subtitle file, in each title folder's Subtitles._ (log 58)), the sixteen Column pills, _Export as CSV / Excel_ (_Exporting…_ in flight) and _Cancel_; **Backup ready** reads _Saved `<folder>` to `<destination>` with N titles._, the count clause dropped with no summary. `{ open, format, onFormat, destination, onDestination, browse, onBrowse, destinationRefused, name, onName, nameRefused, refusal, defaultName, counted, rowLabel, images, onImages, subtitles, onSubtitles, columns[], exportLabel, onExport, done, folderWritten, onClose }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **EnrichmentFlow**                   | `features/enrichment/EnrichmentFlow`         | Chip ×10, Button, ProgressBar, LogConsole, PillTabs, SeasonChoices                                                              | `{ step: 'setup'                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 'running' | 'review', needsKey, offline, scope, fields[], layoutPath, percent, log[], matched, pending: PendingRow[], + handlers }` — **Fetch details** (see §5a) |
| **LibrarySettings**                  | `features/settings/LibrarySettings`          | LinkedFolders, SyncCard, the action rows                                                                                        | Settings → Library (step 76): the **Linked folders** card, the **Sync library** card and three rows. Replaces the Library folders page and the five action rows. See §5c                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **SyncRun**                          | `features/library-sync/SyncRun`              | PageHeader, ProgressBar, Button, PillTabs, Accordion ×n, ProblemRow ×n                                                          | `/sync` (step 76): a sync and a spreadsheet import alike, in four faces: running, cancelled, done, review. See §5c                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **ArrangeFoldersDialog**             | `features/library-sync/ArrangeFoldersDialog` | Modal, FolderShapes                                                                                                             | _How to arrange your folders_, from the Linked folders card (step 76, log 94 Q5). See §5c                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **CodecManager**                     | `features/settings/CodecManager`             | IconButton (Back), CodecRow ×n, ComponentDropZone                                                                               | the **Codecs page**'s screen: the maintainer header (Back, **Codecs**, the lede) over two Settings groups — **Playback component** (the Component row when there is one, then the dashed drop zone) and **Formats** (the Codec summary over the codec rows). `{ landed, onBack, component, summaryLabel, codecs: CodecItem[], onBrowse }` — each `CodecItem`: `{ id, name, exts[], size, builtIn, statusLabel, onRemove }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **ResetDialog**                      | `features/settings/ResetDialog`              | Modal, Button ×2                                                                                                                | the **Reset dialog**, opened by the Storage card's _Reset…_: _Erase everything?_ over _This can’t be undone._, the warning triangle in the icon tile; **What goes** — _Every title, with its watch history, ratings and hearts_ · _Every playlist_ (log 89) · _The library folders list_ · _Every setting, the TMDB key included_ · _Everything in the media folder_ · _An uploaded playback component_ — and **What stays** — _Your library folders and every file in them_ · _Each library folder’s \_meta sheet: scanning the folder again brings its titles back as they were (delete \_meta first to start clean)_ (log 74) · _Your exports_ · _FamilyFlix itself_ — each a 13px heading over a list; a refusal as one 13px `danger` line above the buttons, held until the next press; _Erase everything_ (`danger`, _Erasing…_ and disabled in flight) then _Cancel_ (`secondary`). Focus lands on the card, so Enter alone erases nothing; no type-to-confirm. `{ open, resetting, eraseLabel, refused, refusal, onErase, onClose }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **SeriesEditMenu**                   | `features/series/SeriesEditMenu`             | CornerMenu, MenuItem ×3                                                                                                         | the **Series edit menu**: `EditMenu`'s ⋯ in the series hero's corner, where the movie page's sits, on `CornerMenu`'s furniture — _✎ Edit details_ (→ `/edit?series=<id>`), _⟳ Fetch details_ (→ `/enrich?series=<id>`), a divider, and the **Danger row** _🗑 Delete series_, which opens `DeleteSeriesDialog`. Opens, closes and takes the keyboard as the movie page's does. The series page alone draws it — never the season page. A feature unit, not a `components/` molecule: it navigates and opens a feature's dialog. `{ seriesId, title, episodeCount, linked }` — `linked` handed on to the dialog                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **DeleteSeriesDialog**               | `features/series/DeleteSeriesDialog`         | Modal, GoesAndStays, Button ×2                                                                                                  | the series page's Delete dialog (`page.SeriesPage`), drawing `DeleteTitleDialog`'s body: _Delete “<title>”?_ over _This can’t be undone._, 🗑 in the icon tile; **What goes** / **What stays** as `DeleteTitleDialog` draws them, the same everywhere (log 52 Q4, Q5: a linked show: _Its folder, in your library folder_ kept; a `shared` show: _Its video file(s), which another title plays_); _Delete series_ (`danger`, _Deleting…_ and disabled in flight) then _Cancel_ (`secondary`). No Delete is refused (log 52 Q7). Escape, the scrim, ✕ and _Cancel_ each close it with nothing sent. `{ seriesId, title, episodeCount, linked, open, onClose }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **DeleteMovieDialog**                | `features/movie-detail/DeleteMovieDialog`    | Modal, GoesAndStays, Button ×2                                                                                                  | the movie page's Delete dialog (`page.MoviePage`), `DeleteSeriesDialog`'s shape worded for a film: **What goes** / **What stays** as `DeleteTitleDialog` draws them, the same everywhere (log 52 Q4, Q5), then _Delete movie_; a `shared` film reads _Its video file(s), which another title plays_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **LibraryTree**                      | `features/library-tree/LibraryTree`          | TreeRow ×n (FolderIcon, ChevronRightIcon, StarIcon), Checkbox                                                                   | the **Library tree** (`feat.LibraryTree`, log 85): one organism in three **Tree modes** (`manage`, `pick`, `peek`). Its one read, `GET /api/library-tree`, answers the roots (each listed **Library folder** in the order added, then _Added in FamilyFlix_ over the Managed media directory when it holds a title) and every **Library title** A to Z. A `role="tree"`; each row a `treeitem` at its `aria-level`, laid out by the pure `libraryTreeView`: a Library folder row (its path in mono, or _Added in FamilyFlix_ over the path; _N titles_ or _Not scanned yet_; _Can’t be reached right now_ in danger) opening on a press onto its Title folder rows (the title, its year or **Year range**, `★ 7.4` as a 12px `StarIcon` and the **Shown rating**'s **Score label**, nothing unrated; its folder name in mono, _Linked_ / _Copied_, its counts, the **Details state**'s dot, the danger line); the first 25, then _Show 50 more_ with _N left_; _Nothing in this folder._, _Nothing yet. Press Sync library in Settings to read it._, _No Library folders yet._ **Blank until it lands**; all collapsed on arrival. The prototype's `★` prints out of ten and its dialogs are the real ones made plural (log 85 Q11, Q20). Since step 76: _Details from TMDB_ and _Fetch details_ (row menu and bulk bar) in place of _Synced with TMDB_ and _Sync with TMDB_; _Added in FamilyFlix_ and the _Linked_ / _Copied_ badge go, every video being linked; `peek` is gone with the Library folders page, its one caller. Phase 1 builds `manage` read-only; the toolbar, files, ⋯ menu, Select and the other hosts follow the plan's phases. A fourth mode, **`playlist`** (log 89), for _Add titles_: the host holds the **Pick**, as in `pick`; the titles in `inPlaylist` (the prototype's `disabledIds`) read _In playlist_ and can't be ticked, and a folder's tick picks the rest; a title's press ticks it, and it neither opens nor shows its _Linked_ / _Copied_ badge. The prototype's `library` and `folderList` are its demo data, not props: the tree keeps its one read. `{ mode: TreeMode, height?, pick?, inPlaylist?, onPick?, onEdit?, onSync?, onSyncMany?, onOpenFolders?, onOpenTitle? }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **PlaylistGrid**                     | `features/playlists/PlaylistGrid`            | PlaylistCard ×n, RowEditButton, PlaylistNameModal, ConfirmDialog                                                                | the **Playlists tab**'s body (`feat.PlaylistGrid`, log 89): _Playlists_, the Edit pill (with cards only) and, while editing, _Delete playlists you no longer need. Their titles stay in your library._; _New playlist_ at the right; _N playlists_ over the cards in the order made. None made: _No playlists yet_ and _New playlist_. A search that finds none: _Nothing here_, _No playlist matches “{query}”._ A card's Delete asks first, then offers _Undo_ for 7s                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **PlaylistDetail**                   | `features/playlists/PlaylistDetail`          | DetailBackdrop, PlaylistItemRow ×n, Menu, PlaylistNameModal, ConfirmDialog, PlaylistAddModal                                    | the **Playlist page**'s organism (`page.PlaylistPage`, log 89): the first title's backdrop, Back, _PLAYLIST_ over the name, _Play_ or _Resume · 3 of 9_ (with titles only), the ⋯ (_Rename_, _Delete playlist_), _3 titles · 5h 10m_, the **Loop** pill (`aria-pressed`), _Add titles_, the rows, and the line on what happens after the last title. A row's ⋯ holds _Move up_, _Move down_ (each disabled where it has nowhere to go, issue 847; the prototype leaves it out) and _Remove from playlist_. Empty: _Nothing in this playlist yet_ and _Add titles_. Not there: _That playlist isn’t here_ and _Back to playlists_, in the Season page's message shape                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **PlaylistAddModal**                 | `features/playlists/PlaylistAddModal`        | Modal (`picker`), SearchBar, PillTabs, LibraryTree (`playlist`), Button                                                         | **Add titles** (`feat.PlaylistAddModal`, log 89): _Movies_ and _Series_ are flat lists, A to Z, each row's _Add_ / _✓ Added_ acting at once; the first 25, then _Show 50 more_ with _N left_; a search that finds none, _Nothing matches “{query}”._ _Folders_ is the Library tree: ticks are picked, then _Add N titles_ adds them. The foot says _A season is added from its own page._ or _Tick a folder to pick every title in it._; _Done_ closes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **AddToPlaylist**                    | `features/playlists/AddToPlaylist`           | PlaylistButton, PlaylistNameModal                                                                                               | what the Movie, Series and Season pages place (log 89): the playlists read, the tick a press adds or removes with its _Undo_, and _New playlist…_, whose notice offers _Open_ for 7s                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **ManageLibrary**                    | `features/manage-library/ManageLibrary`      | PageHeader, LibraryTree (`manage`)                                                                                              | the **Manage library page**'s organism (`page.ManageLibraryPage`, log 85): the maintainer header (Back, _Manage library_, the lede _Every title in your library, folder by folder. Find one, then edit its details, clear them, or delete it. Pick several to do it to all of them._) over `<LibraryTree mode="manage">`, in the one page column (960px, step 76), its _Library folders_ link onto Settings. The _Movies_ / _Series_ tabs, `?tab=` (read past) and `TitleRow` retired. No model.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **ClearDialog**                      | `features/manage-library/ClearDialog`        | Modal, GoesAndStays, Button ×2                                                                                                  | the **Clear dialog** (log 47 Q13), the Reset dialog's shape: the accent tile, _Clear details?_ and its sentence, the path in the mono well, **What goes** / **What stays**, _Clear details_ (_Clearing…_ in flight) before _Cancel_. `{ title, clearing, onConfirm, onClose }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **DeleteTitleDialog**                | `features/manage-library/DeleteTitleDialog`  | Modal, GoesAndStays, Button ×2                                                                                                  | the **Delete dialog** (log 47 Q12), the same everywhere, shell or browser (log 52 Q4, Q5): _Delete “Coco”?_ over _This takes the movie out of FamilyFlix. It can’t be undone from here._, the path well, **What goes** / **What stays** by the title's **Linked files** (FamilyFlix's copy goes for a copied title, whose original stays: _Your original, in its library folder_, which a sync leaves out; an unreachable title's files stay). A linked title's files always stay: _Its folder, in your library folder_ (or _Its video file(s), in your library folder_) under **What stays**. When the Linked files are `shared` (every video another title's), **What stays** reads _Its video file(s), which another title plays_. Then _Delete movie_ / _Delete series_ (`danger`, _Deleting…_ in flight) before _Cancel_, never _Delete folder_. No Delete is refused (log 52 Q7). `{ title, deleting, onConfirm, onClose }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **GoesAndStays**                     | `features/manage-library/GoesAndStays`       | —                                                                                                                               | **What goes** beside **What stays**, two even columns: each 12px uppercase tracked heading (What goes in `--color-danger`, What stays in `--color-text-faint`) over its list, each line led by ✕ in danger or ✓ in success. Both dialogs draw it. `{ goes, stays }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Found-file choice**                | `features/movie-form/FoundFileChoice`        | radio rows, the dashed picker                                                                                                   | a film Resolve whose folder holds two or more videos draws, in place of the Video FileField, the _Video_ label beside a `radiogroup`: one 42px row per video by name (the radio dot, the name in mono), the first preselected, the chosen one in `accent-soft` with the `accent-line` border; under them the dashed _Choose video file_, the slot's own label, whose pick joins the group as its last row, chosen. One video or none: the FileField, as before. Drawn by `MovieFormFiles` in the video slot's place, handed one **Found file** slot per video: it parses no path. `{ videos: MovieFormFile[], video, onChoose(video), onPick }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **ProblemRow**                       | `features/library-sync/ProblemRow`           | Button ×2, the face slot: mol.FieldDiff / FolderPicker / Button                                                                 | one **Problem** of the review, a sync's or an import's (§5c), in the Sync `DecisionRow`'s layout. The head is a 10px dot by kind: `danger` for `no-folder`, `no-video`, `unplaced` and `failed`, `accent` for `ambiguous`, the Sync's conflict gold `#c9a86a` for `differs`, faint for `no-row`, `missing-meta` and `off-layout`, `danger` for `missing` (log 66). Then the title, the reason under it, _Resolve_ on every kind but `differs`, `missing` and `off-layout`, and _Skip_ on every kind. **The face slot** sits under the head and is chosen by kind. `differs` draws `mol.FieldDiff` as _Yours \| Spreadsheet_, the sheet chosen by default, _Apply choices_ and _Keep all mine_ (Dismiss); its reason is _The spreadsheet has different values for fields you already filled in._ `ambiguous` draws the `FolderPicker`. `no-row` draws _Import as “Ironwood (2018)”_ (`secondary`, `sm`), the folder imported under the name a Folder scan would give it. `missing` draws **Take out** (`secondary`, `sm`), _Take out of library_ for a film or a show with every episode gone, else _Take out 3 episodes_; no confirm, and _Skip_ keeps the title. Step 76 adds three kinds: `loose` (`#c9a86a`, no _Resolve_, no face, _Skip_ only), `several` (accent, no _Resolve_, a 200px card per match, _Movie · 1963 · Drama_, no poster and no _% match_) and `none` (faint, no _Resolve_, the dashed _Search by title_, which opens the `TitleSearch` box in its place). Every other kind has no face. A show's `failed` row is folded (log 42 Q11): one row titled with the show, its reason the count and the first error — _3 episodes couldn't be copied: no space left on device._ — its _Resolve_ the **Series Resolve** when the series is held, else the form. Drawn in `mol.ProblemRow.dc.html`, the `FolderRow` precedent — a `mol.` file for a feature-local unit — so a bare row and a grouped one share one template. `{ problem: ImportProblem, onSkip, onApply(choices), onPick(folder), onImportAs, onTakeOut }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **FolderPicker**                     | `features/library-sync/FolderPicker`         | buttons ×n                                                                                                                      | an `ambiguous` row's **Folder picker**. It takes `CandidatePicker`'s shape, a horizontally scrolling `group` of cards under the head, but has its own pixels: no poster and no _% match_. Each **Candidate folder** is a 220px card on `--color-surface-2` with the `--color-border-soft` hairline, its border `--color-accent-line` on hover. The card holds the 32px accent folder tile, then the folder's name (13px 600), its path in mono (12px faint) and its video count as a faint pill (_1 video_ / _N videos_). A press imports the row from that folder. A folder with no video or several turns the row into that folder's `no-video` Problem, redrawn in place, whose _Resolve_ is the **Found-file choice**. It is feature-local, not a shared molecule, because a folder is not a TMDB Candidate (log 23 Q40). `{ candidates: CandidateFolder[], onPick(folder) }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

### The Movie form's two kinds

> Since step 76 (log 94 Q25) the form has no add: what follows on the **Kind tabs**, the plain
> add, the **Show folder pick** and its four props is history. The edits and the Resolves stand,
> their routes at `/edit` in place of `/add`.

On a plain add the header row carries the **Kind tabs** — PillTabs labelled _Kind_, _Movie_ /
_Series_, after the heading and pushed to the row's end. Beside an edit or a Resolve there
are no tabs: a film edit or a film Resolve is the movie's form, the **Series edit job** and
the **Series Resolve** the series'. The series kind reads _Add a series_, its lede
_Pick the poster and every episode's video and subtitles for this series._, the placeholders
_Series title_, _2019–2023_ and _A short synopsis of the series_, and _Created by_ /
_Creator name_ for the credit; its Files card holds the Poster slot, the Backdrop slot, the _Season posters_
list, the _Episodes_ label beside one EpisodeFileRow per episode file, and _＋ Add episode
files_ under them — no video slot of its own. **Season posters** (log 42
Q21): a 13px faint caption over one `FileField` per Season the episode rows hold, in season
order, labelled `S01`, `S02`… — a held poster its stored name (`S01-poster.jpg`), a picked
one its file's, an empty slot the dashed _Choose poster for season 3_; ✕ takes one away on
save. Drawn once a row holds a season, on the add and the Series edit job alike. The shared fields are one record both kinds draw, and each
kind's files are held side by side, so a switch either way loses nothing.

The series Files card is `SeriesFormFiles` (`features/movie-form/SeriesFormFiles`). Beside
its poster, Season poster, episode and still props it takes the **Show folder pick**'s four,
all required: `onAddShowFolder` (`null` draws no _＋ Add show folder_ — a browser, or beside
a plain add), `showFolder` (the picked folder, absolute; `null` draws no Show folder row; the
row is `FileField` with `truncateStart`, ellipsised from the start so the folder's own name
always shows, the full path its `title`),
`onRemoveShowFolder` (the row's ✕) and `straySubtitles` (counted in one line under the
episodes, nothing at zero).

**The Series edit job** (`/add?series=<id>`, the ⋯ menu's _Edit details_): heading _Edit
details_, the shared fields prefilled from the series, the Poster slot holding its poster,
and one EpisodeFileRow per held episode in season then episode order — its numbers, title,
subtitles and ✕, the mono line its **Source file** when the library knows one, else its
stored video's name. A ✕ removes the episode on save; _＋ Add episode files_ appends picked
rows. _Save changes_ and _Cancel_; both land on the series page.

**The Series Resolve** (`/add?kind=series&problem=<id>`, an `unplaced` row's _Resolve_): the
_Resolving import_ banner over the series form, one EpisodeFileRow per found video with its
path as the mono line and its numbers prefilled by the **Numbering guess**, every number
editable. _Save & continue_ and _Skip this one_, as the film Resolve's.

**The gate rule.** Save's enabled state is the kind's gate and nothing else — a closed Save
is a disabled button, never a message:

- **Movie** — a title and a video.
- **Series** — a title and complete episodes: at least one EpisodeFileRow, every row's
  season and episode number at least 1, and no (season, number) pair twice.

Domain model — `PosterCardMovie` and the form/import/player models — should be promoted to
`src/types/`. The canonical movie record (id, title, year, genres[], runtime, rating,
director, cast[], watchState, resumePosition, files{video,poster,subtitles[]}) is the
SQLite row; the prototype's `view(movie)` mapper is the reference for what each component
needs.

---

## 5aa. Series (TV) — new in this revision

Series are a **separate top-level tab**, not mixed into the movie rows. Everything below is
additive; the movie flow is untouched.

**Screens**
| Surface | File | Notes |
| --- | --- | --- |
| Library → Series tab | `page.LibraryPage` | segmented Movies/Series control in the header; Series tab = episode Continue Watching row (with **Continue edit**, a card removing its whole series, log 87) + an "All series" grid (reuses `LibraryGrid` + `PosterCard`) under the **Row view** _All_ (its default); under _By genre_, `SeriesRows`: a `GenreRow` per series genre and the Other series row last, each _View all_ opening the series Genre page (log 63, `handoff-row-view/`) |
| Series detail | `page.SeriesPage` | same hero shape as MoviePage (poster, year range, season/episode count, rating, genres, synopsis, creator/cast) + a **Seasons** grid of `SeasonCard`. The check beside Play, named _Watched_, opens a 240px left-aligned `Menu` (log 88): _Mark series as watched_ and the **Danger row** _Reset all seasons_, the same two words whatever the state. After the heart, the round `PlaylistButton` (log 89), which adds the whole series |
| Season episodes | `page.SeasonPage` | the series' Detail backdrop behind it, header (series → season), _Resume Enn_, the 38px **Watched ▾** pill, which opens a 240px right-aligned `Menu` (log 88): _Mark season as watched_ and the **Danger row** _Reset season_; beside it the `PlaylistButton` pill, _Playlists ▾_, which adds the season (log 89); the `EpisodeRow` list; and _Other seasons_, a `SeasonCard` for each season but this one, in `repeat(auto-fill, minmax(160px, 200px))` |
| Player | `feat.PlayerControls` | unchanged for movies; for episodes the title reads `Show · S02E04 · Episode title`, an **Up next** card appears in the last 15s, and _Previous episode_ / _Next episode_ stand in the transport row, with _Episodes_, the **Player list** (log 91), directly before _Fullscreen_ |

**Decisions** (settled with the user): separate tabs · season posters → its own episode page
(not tabs or an accordion) · episode row shows thumbnail, number+title, air date, watched
check, resume bar (no synopsis, no runtime, no filename) · Continue Watching holds **episode**
cards, not one card per series · the only player additions are **auto-play next with a
countdown** (Play now / Cancel), **Episode skip** (_Previous episode_ / _Next episode_, log 86) and
the **Player list** (_Episodes_, log 91): no skip-intro.

**Episode skip** walks the show by season, then number, across seasons, watched or not;
`episodeBefore` and `episodeAfter` are the reference. A press marks nothing: the episode left keeps
its position (watched only past the Finish threshold), and the new one opens at its own. _Play now_
still marks watched.

**On-disk shapes the importer accepts** (shown verbatim in the Import setup):

```
Heat (1995)\                The Show (2019)\
  Heat.mkv                    Images\poster.jpg
  Images\poster.jpg           Season 01\
  Images\backdrop.jpg           The Show S01E01.mkv
  Subtitles\English.srt         Images\poster.jpg
                                Images\Stills\S01E01.jpg
                                Subtitles\S01E01\English.srt
```

A folder with one video is a film; one with Season folders (`Season 01`) is a series. Each
episode's number comes from its filename (`S01E03`, `1x03`), its season from its Season
folder. Art goes in `Images\`, named ending in `poster` or `backdrop`; subtitles go in
`Subtitles\`. Anything it can't place lands in the review list (log 76).

**Data notes for implementers:** the prototype models episodes as
`{ key: '<seriesId>-<season>-<episode>', season, number, title, airDate, runtime, watched,
progress, g1, g2 }` with watch state in one flat `epState` map keyed by that string — in SQLite
this is a `series`, `season`, `episode` trio plus the same `watch_state` columns the movie
table already has. `nextEpisodeOf(seriesId)` (resume the part-watched one, else the first
unwatched) is the reference for both the series **Resume** button and Continue Watching.

---

## 5a. Enrichment (TMDB) — `src/features/enrichment/`

**Fetch details** is its one name on every surface since step 76 (log 94 Q31): the ⋯ menus
(_⟳ Fetch details_), Manage library's row menu and bulk bar, and the flow's heading, _What to fetch_
and _Fetch again_. **Sync** now means the library's (§5c), which runs a second enrichment of its own.
Where this section differs from these lines, these lines hold:

- **Entry points**: a title's ⋯ menu, and Manage library's picked titles. The Network row (_Sync
  metadata & posters_) and the import's checkbox went; Network keeps the key and its test.
- **Scopes**: _Just this movie_ (or series) and _Pick titles_. _Only what's missing_, _Everything_
  and _Just what was added_ went, and `?added=` with them.

**New in this revision.** The first and only feature that touches the network; everything
else stays offline-first. Three surfaces, one flow component.

**Entry points**

1. **Settings → Network → "Sync metadata & posters"** — the primary route. The Network
   section also owns the API-key field and _Test connection_.
2. **Import setup → "Also fetch metadata and posters from TMDB"** checkbox — opt-in; on
   _Finish_ the import review hands straight off to a full-library run.
3. **Movie or series detail → ⋯ menu → "Fetch details"** — single-title run (`scope: 'single'`),
   returns to that title when done (_Back to the movie_ / _Back to the series_).

**Three steps** (`setup` → `running` → `review`), mirroring ImportFlow so the two read
as siblings:

- **setup** — key/offline banners, scope radio cards (_Only what's missing_ | _Everything_ |
  _Just this movie_, or _Just this series_ from a series), the field chips, and _Where it is saved_ (log 58): no toggles, two rows, **Your library** (badge _Required_) and **Your library folders** (mono `E:\Movies\<title folder>\Images`, with several folders `<title folder>\Images in each library folder`; badge _Always_), the note under the card always drawn: _Art goes into each title folder's `Images` folder, only where there isn't one already: nothing of yours is ever replaced. The sheet in `_meta` is FamilyFlix's own and is kept up to date._ The done summary reads _Saved to your library, each title folder, the sheet in \_meta._ Start is `secondary` +
  inert until `tmdbConnected && online`. Arriving from a run (log 54), _Finish_ on a run
  carrying `enrich` pushes `/enrich?added=<run.startedAt>` and a third card is drawn beside the
  library's two, chosen: **Just what was added**, _3 titles this run brought in_, in the same
  `scopeCard` / `scopeDot` styles. It is drawn only with `?added=`; "added" means every title
  created since the run started plus a held series that took new episodes, its fields planned
  as _Everything_'s.
- **running** — determinate ProgressBar (count is known up front, unlike the import scan),
  LogConsole, elapsed/ETA, _Stop_ (keeps what was already fetched).
- **review** — two stat tiles + a list of rows that need a human. Three row kinds:
  `ambiguous` (horizontal poster-picker of candidates + % match + "Search by title"),
  `conflict` (`mol.FieldDiff` as **Yours | TMDB**, the field-by-field two-column diff, per-field selection, then
  _Apply choices_ / _Keep all mine_), `missing` (manual TMDB search box). Every row has _Skip_.
  The search box, a `missing` row's and the one _Search by title_ opens, carries the 13px
  faint caption _Try another title. The one you pick becomes its title._ — the **Title fix**:
  a pick from a `missing` or `ambiguous` row makes the candidate's title the title's own. A
  series' row reads exactly like a film's. Above the rows, the **Kind filter** as the
  Import review's — `PillTabs` labelled _Decision kinds_, _All N_, _Ambiguous_, _Missing_,
  _Conflict_, drawn with two kinds or more — and _Skip all_ (`ghost`) at its end while a
  kind is chosen. Filtered, never grouped: a Sync raises one Decision per title.
- **Seasons** — `SeasonChoices` (`features/enrichment/SeasonChoices/`), a single-series run
  only, under the tiles and above _All done_ and the rows, so it is drawn on _All done_ too.
  The Group heading _Seasons_, then one card per **Season choice**, 12px apart, each a
  horizontally scrolling `group` labelled _Posters for S02_: the 112px 2:3 tile with `S02`
  (serif 24px 700, white, shadowed) over its held Season poster, else the series' gradient,
  captioned _Current poster_ or _No poster yet_; a 1px `--color-border-soft` rule; then up to
  ten choices — the season's own, then the series' — each `CandidatePicker`'s 132px card with
  no title, meta or score, the series' marked with the faint pill _Series poster_. A choice
  is an `aria-pressed` button named _Poster 2 for S02_ / _Series poster 5 for S02_, its border
  `--color-accent-line` on hover and while it is the season's pick, the 3px focus ring on
  keyboard focus. A press stores that image as the season's poster, replacing the held one —
  no snackbar, no confirm. A press TMDB or the disk refused draws the **Poster refusal**
  (log 75) once that season's Busy phase is back to `idle`: _That poster wasn’t saved. Try
  again._ inside the card under the picker, 10px above, 13px sans, `--color-danger`,
  line-height 1.5, `role="status"`; none of that season's choices reads pressed while it is
  drawn, and the held caption is unchanged. It goes at that season's next press; another
  season's card is untouched. Still no snackbar.
  `{ seasons: SeasonChoice[], onChoose(season, path), seasonPhase(season), seasonRefused(season) }`

**Decisions this encodes** (settled with the user before design):

| Question       | Decision                                                                                                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where it lives | Settings row + own screen; Import checkbox; per-movie action                                                                                                                                                               |
| Storage        | Library DB is the source of truth; the **Layout fill** adds art into each title folder's `Images` and the **Library sheet** is kept in `_meta/` (log 58, log 74), neither a toggle, nothing of the household's overwritten |
| Fields         | Synopsis, Poster, Backdrop, Runtime, Year, Genres, Director, Cast, Original title, TMDB score                                                                                                                              |
| Rating         | **Untouched.** TMDB's score is a _separate_ field beside the household rating                                                                                                                                              |
| Conflicts      | Ask per movie in the review step — never a silent overwrite                                                                                                                                                                |
| Matching       | Post-run review with a poster picker; no mid-run interruption                                                                                                                                                              |
| API key        | Settings → **Network**: key field + _Test connection_; enrichment sits under it                                                                                                                                            |
| Offline        | Explicit banner + Retry; the rest of the app is unaffected                                                                                                                                                                 |

**Server-side note for the implementers:** the run is a pass over the _already-imported_
library keyed by title + year — not a second filesystem scanner. The `tmdb_id`
column finally gets a value. The Layout fill, which only adds, and the Library sheet writer,
which only rewrites `_meta/familyflix-library.csv` and makes the one **Meta move**, are the
only writers into a Library folder (log 58); a folder the fill can't write is one Warning
line.

---

## 5b. Welcome splash → `src/App/` (log 55)

From the frozen `handoff-welcome-splash/`, option **2a** (_Bounce, sweep, handoff_), its
alternatives 1a to 1f for reference only. The renderer's cold-start animation, played once
per window session on a **Cold start**, after the shell's **Start-up splash**: the Fs drop
in, _FamilyFlix_ rises letter by letter, a light sweeps both, and the wordmark glides into
the header. No route, no server change. Its sound, the **Welcome tune**, is scored in its own
handoff, `handoff-welcome-tune/` (log 62): the README there is the score, played by
`createWelcomeTune` from `welcomeScore` through `useWelcomeTune`.

| Unit              | Target                     | Role                                                                                                                                                                                                              |
| ----------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WelcomeProvider` | `src/App/WelcomeProvider/` | Decides whether the welcome plays, owns the phase and its timers, wraps `<Routes>` in the **Home layer**, listens for a skip, leaves focus where it is at the end; mounted in `App` inside `SnackbarProvider`     |
| `WelcomeSplash`   | `src/App/WelcomeSplash/`   | Draws the layers: `bg`, the FF mark (`MARK_F1`, `MARK_F2`, `MARK_VIEWBOX` of `src/tokens/brand.ts`) and the wordmark's ten letters; `role="status"`, `aria-label="Opening FamilyFlix"`, every layer `aria-hidden` |
| `useWelcome`      | `src/App/useWelcome/`      | Answers `{ wordmarkRef, wordmarkHidden }` to `MainLayout`'s `LogoMark`; outside a provider, a no-op ref and `false`                                                                                               |
| `welcomeStep`     | `src/App/welcomeStep/`     | The pure step over `{ phase, ready, skipped }`, with the events `'introEnded' \| 'ready' \| 'skip' \| 'handoffEnded' \| 'skipEnded'`                                                                              |

**Phases.** A **Welcome phase** is `intro`, `holding`, `handoff`, `skipping` or `done`:

- `intro` (the **Welcome intro**, 1950ms, amended; 900ms under reduced motion) at `introEnded`:
  `handoff` when ready, else `holding`. An early `ready` is recorded without leaving
  `intro`: a home that is ready early never cuts the sequence short.
- `holding` (the **Welcome hold**) at `ready`: `handoff`, or `skipping` if skipped.
- `handoff` (the **Wordmark handoff**, 500ms; 400ms reduced) at `handoffEnded`, and
  `skipping` (150ms) at `skipEnded`: `done`.
- **Ready** is the header wordmark mounted (`wordmarkRef` receiving its element once
  `StartTabGate` has settled), never the rows.

**Curves.** Three new motion tokens in `src/tokens/motion.ts`, beside `easeOut`; no
`cubic-bezier(` outside that file:

| Token       | Value                            | Drives                                  |
| ----------- | -------------------------------- | --------------------------------------- |
| `easeDrop`  | `cubic-bezier(0.3, 0.6, 0.4, 1)` | each F's drop-in (520ms, F2 150ms late) |
| `easeSweep` | `cubic-bezier(0.4, 0, 0.2, 1)`   | the light's sweep over the mark (700ms) |
| `easeGlide` | `cubic-bezier(0.3, 0.7, 0.2, 1)` | the wordmark's glide to the header      |

The letters rise on `easeOut`; the mark, splash and Home layer fade on `easeOut`.

**Geometry.** `scale = min(innerWidth / 480, innerHeight / 270)`, read once at start. The
mark is `132·scale × 80·scale`, centred `26·scale` above the window's centre; the wordmark
is Source Serif 4 700 at `30·scale` px, centred `42·scale` below, _Family_ in `text` and
_Flix_ in `accent`. The handoff lands it on the header's measured `LogoMark`, which stays
`visibility: hidden` while `wordmarkHidden`.

**The Welcome hold.** If the home is not ready when the intro ends, the splash keeps the
intro's last frame with a **Logo loader** at the mark's width (`132·scale`) in the mark's
place, beating, no label, `aria-hidden`; on ready the handoff runs from there, the loader
fading out as the mark would.

**The skip.** Any `pointerdown` or `keydown` on `window`, in the capture phase, while the
welcome is up, is swallowed with `preventDefault` and `stopPropagation`, so skipping never
presses what lies beneath. Ready: the splash goes at once, the Home layer fades in over
150ms, the header wordmark is shown, then `done`. Not ready: the **Welcome hold**, ending
the same way on ready. A skip during the handoff finishes it at once.

**Reduced motion.** No drop, blur, sweep or glide: mark and wordmark fade in, hold, and
the splash fades out, 900ms plus 400ms. Hold and skip behave as with full motion.

**Focus.** Never trapped; at `done`, after a full welcome or a skip, focus moves to the
header's logo button. _Amended below: focus stays where it is._

**Amendments.** Departures from the frozen folder, which stays as `e9c9d09c` left it
(`App.welcomeSplashSpec` pins it):

- **The letter sweep copies paint their band once** (`background-repeat: no-repeat`). The
  2a `letters` copies set `backgroundSize: '300% 100%'` and no repeat, so before its run
  a repeating band rests on each glyph's right edge (white over _Flix_, orange over
  _Family_), and after it on its left. The gradient, size and positions are kept.
- **Focus stays where it is at `done`**, the document body as a page load leaves it. The
  header **Wordmark** is no control (issue #509), and the next focusable element is the
  search bar, whose caret (and, on a touch screen, keyboard) no start should raise.
- **The intro lasts 1950ms, not 1750ms.** The last letter's sweep (`1150 + 9·45` for
  380ms) ends at 1935ms, so at 1750 the glide began with the light still on _lix_. The
  sweep's own timing is kept; the intro waits it out.

---

## 5c. Library sync → `src/features/library-sync/` (step 76, log 94)

Videos are only ever linked, so adding a title is: put it in a linked folder, press **Sync
library**. One list of folders, one button, one run, one review. The handoff's README
(`handoff-library-sync/`) holds every state, sentence and measure; what log 94 changed in it is
drawn here and said below.

**Settings → Library** (`feat.LibrarySettings`), 18px between its blocks:

1. **Linked folders**, a card: its line, the text button _How to arrange your folders_ (13px 600
   dim, accent on hover), then a `FolderRow` each, 8px apart, or the dashed _No folders yet. Add the
   folder that holds your movies and series._ Under them _Add a folder_: the mono path field,
   _Browse…_ and _Add folder_, over _Adding a folder starts a sync._ or the refusal
   (`role="alert"`). `/settings?add=folder` arrives with the field focused.
2. **Sync library**, a card: the status line (_Last synced yesterday · 4 need attention_, the count
   a button onto the review), a second faint line when details will be skipped, and the button.
   While a run is live, a 6px bar, the progress line, _Cancel_, and the button reads _View
   progress_. **With only unreachable folders the button is disabled** and the second line says why:
   _None of your folders can be reached right now._, or with a single folder _Your folder can't be
   reached right now._ (Q10).
3. Three rows: **Manage library**, **Import from spreadsheet**, **Back up library**.

**How to arrange your folders** (`feat.ArrangeFoldersDialog`): the `Modal` of that name at
`--modal-w`, holding `FolderShapes` as Import setup drew it, with two words corrected: the heading
_What the scanner accepts_ went, the dialog's title saying it, and _a scan_ reads _a sync_. It gains
one rule: _A video on its own, outside any title's folder, is left where it is. It needs its own
folder._

**The run** (`feat.SyncRun`, `/sync`) belongs to the app, not to the screen: leaving it stops
nothing. Its faces:

- **Running**: the step line (an `ol`, `aria-current="step"` on the active one), the headline, the
  stat line, the 10px bar, the current item in mono and _Elapsed 0:14_. **Until the videos are
  counted there is no total: no stat line is drawn, the bar is empty and the current folder still
  moves** (Q12). The line's height is kept, so nothing jumps. Settings' card does the same.
- **Cancelled**: what was kept and what to press, in each stage's words, with _Sync library_ and
  _Back to Settings_. **An import has its own**: _Import cancelled_, _The titles added so far were
  kept. Start the import again to add the rest._, and _Start import_, which reads the same file.
- **Done**: the tick, _4 titles added_ or _Everything is up to date_, the quiet notes, _Done_ and
  _View library_.
- **Review**: the two tiles, the quiet notes, _Needs attention_ with the **Kind filter** and its
  bulk actions, then _In your folders_ and _Matches on TMDB_, each with its count, hint and _Skip
  all_; an import has one section, _In your spreadsheet and folders_. Problems sharing a title are
  one `Accordion`, hard kinds first. Nothing left reads _✓ All done_.

**Quiet notes** are 13px faint, never red: no key (_… because there is no TMDB key._, with _Add a
key_), **a refused key** (_TMDB refused the key. Details and posters were skipped._, with _Add a
key_), offline, and a folder not reached. While running they are in the future tense and stage 2
reads _(skipped)_. A connection lost midway reads as offline.

**Search by title**, on a `none` row, opens the `TitleSearch` box in the row's face, the title
filled in and focused. What it finds redraws the row as `several`; nothing found says so under the
box and keeps the row.

**The empty home** (`page.LibraryPage`): with no title at all the header stays and the shelves give
way to _Your shelves are empty_, with _Add a folder_ onto `/settings?add=folder`.

**Retired with step 76:** `page.LibraryFoldersPage`, both scans, _Add a title_, `ImportModeChoice`,
`EnrichCheckCard`, the import's own run and review, Network's sync row and three of the Enrichment
scopes.

The prototype's **Library states** tweak opens each state directly.

---

## 6. Layout + Pages → `src/layouts/`, `src/pages/`

> Status: **all screens are extracted as `page.*.dc.html` files and the root template is a
> pure router** — ten `<sc-if>` → `<dc-import>` mounts, with the logic class as the sole
> state container. Each page receives one typed model object built in `renderVals()`.

| Page (prototype file)       | Target                    | Composition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page.LibraryPage` ✅       | `pages/LibraryPage`       | browse header (SearchBar, then the **Header end**: FilterDropdown ×3, Genre, ★ Rating and Sort, + gear → Settings; no _View_ or _Quality_ pill, log 73, `handoff-header-fit/`), then the body the current tab's **Row view** picks (log 63, `handoff-row-view/`), set from the Genre dropdown's **View rows**. Movies under _By genre_ (the default): `MovieRows`, ContinueCard row + Favorites row + `GenreRow` ×n + the Other row (`GenreRow`, _Other movies_) last; under _All_: `MovieGrid`. Series under _All_ (the default): `SeriesGrid`, episode ContinueCard row + Favorites row + _All series_ grid; under _By genre_: `SeriesRows`, the Other series row last. **Continue edit** (log 87): in all four bodies the Continue Watching heading is followed, 12px on and centred on it, by `RowEditButton` and, while editing, the hint _Remove titles from this row. Your progress is kept._ (`role="status"`, 14px `text-dim`); `ContinueRow` owns the mode, so changing the tab or the Row view, or leaving Browse, ends it and takes the removal snackbars off. **Playlists** (log 89): a third **Library tab**, whose body is `PlaylistGrid` and whose header draws the search alone, _Search your playlists_. On the other two a started playlist is the first Continue card, in all four bodies; a search narrows those cards by name and a rating band leaves them out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `page.GenrePage` ✅         | `pages/GenrePage`         | genre header (SearchBar, then the **Genre header end**: the two Then pills, _{Genre} with_ and _and_ (issue 760), + Sort FilterDropdowns; issue 761) + `LibraryGrid`; an `other` mode at `/genre-less`, headed _Other movies_, lists every film with no genre. The **series Genre page** (log 63, `handoff-row-view/`): the same page under `?tab=series`, opened by a series row's _View all_ at `/genre/:name?tab=series` and by the Other series row's at `/genre-less?tab=series` (its `other` mode headed _Other series_); drawn as the movie one (Back, the name over `N of M titles`, search, Sort, the grid), its cards opening the series page. `GenreTitles` serves both kinds. The **Second genre** (log 80, `handoff-second-genre/`): up to two _Then_ `FilterDropdown`s between the SearchBar and Sort (220px menus): _Any_ with the chain's count, then the **Next genres** busiest first, each with its count (the counts ignore the search). The first is drawn when some title's genres begin with the Genre and go on, the second when a second is picked and that chain goes on; neither before its read lands, nor on the _Other_ pages. A pick keeps titles whose genres begin with the chain (`?second=`, `?third=`); the count line's `all` stays the Genre's. A pick that leaves nothing reads _No matches_: `Nothing in Horror, then Comedy matches “…”.` with a search, `No movies are filed as Horror, then Comedy.` without (`series` on the Series tab)                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `page.MoviePage` ✅         | `pages/MoviePage`         | backdrop + poster + meta (StarRating, Chip tags, director/cast) + actions, the round `PlaylistButton` after the heart among them (log 89); the Danger row's **DeleteMovieDialog** (log 52 Q4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `page.SettingsPage` ✅      | `pages/SettingsPage`      | grouped settings hub: **Library** (`feat.LibrarySettings`, §5c) · **Playback** (the **Codecs row** → `/settings/codecs`, its line the Codec summary + default-subtitle FilterDropdown) · **Display** (the _Ultrawide margins_ Toggle, _Fill in ratings from TMDB_, the _Show video quality_ Toggle (on by default; off hides every poster's tag, nothing else; its line _Tag each poster with how sharp its video is: 4K, 1080p, 720p, 480p or SD._), the _First genre only_ Toggle (off by default; on, each title shows only under its first genre; its line _Show each title only under its first genre, so it sits in one row and on one genre page. Off, a title shows under every genre it's filed in._), the _Half-star rating filter_ Toggle (**Half-star bands**, log 83; off by default; on, the Rating pill lists half-star chips and each Poster card prints the **Percent label**; its line _Pick ratings by half stars, so 2.5 shows titles from 2.5 to 2.9 stars, and show each poster's rating as a percent. Off, the filter picks whole stars and posters show the score out of ten._; drawn once the settings read lands, no snackbar), the _Moving backdrop_ Toggle (log 92; off by default; on, a movie's or series' page fades in its **Backdrop clip**, off, the stills are back and the clips are kept; its line _Play a short, silent clip from the movie or show behind its page. FamilyFlix makes the clips little by little in the background and keeps them in its media folder, about 1 MB each. Off, the page shows its picture._; drawn once the settings read lands, no snackbar), then the _Start on_ row: `mol.PillTabs` _Movies_ / _Series_ / _Playlists_ (log 89) choosing the **Start tab**, no snackbar) · **Network** · **Storage** (media folder, _Open folder_, space, then a divider and the _Factory reset_ row, whose `danger` _Reset…_ opens the **Reset dialog**) · **About** |
| `page.CodecsPage` ✅        | `pages/CodecsPage`        | the page column around `feat.CodecManager`; reached from the Codecs row, Back to Settings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `feat.SyncRun`              | `pages/SyncPage`          | `/sync`: the run, its result and its review, a sync's or an import's (§5c); its Landing `/settings`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `page.ManageLibraryPage` ✅ | `pages/ManageLibraryPage` | `/settings/library`: the maintainer sheet around `ManageLibrary`; reached from the Library group's _Manage library_ row, its Landing `/settings`; its **DeleteTitleDialog**'s _What stays_ reads _Its video file(s), which another title plays_ for a `shared` title (log 51 Q8, log 52 Q4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `feat.PlayerControls` ✅    | `pages/PlayerPage`        | full player surface + subtitle overlay (player is one self-contained screen)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `feat.MovieForm` ✅         | `pages/EditTitlePage`     | `/edit`: the two edits and the two Resolves (step 76)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `feat.ImportFlow`           | `pages/ImportPage`        | `/import`: setup only; _Start import_ opens the Sync run (§5c)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `feat.EnrichmentFlow` ✅    | `pages/EnrichmentPage`    | **Fetch details**: setup → running → review (see §5a)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `page.SeriesPage` ✅        | `pages/SeriesPage`        | series hero + Seasons grid (see §5aa); the check that opens the show's Watched menu (log 88); the **Series edit menu** (⋯) in the hero's corner and its **DeleteSeriesDialog**, with the `shared` wording (log 51 Q8, log 52 Q4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `page.SeasonPage` ✅        | `pages/SeasonPage`        | episode list for one season, its **Watched ▾** menu and _Other seasons_ as Season cards (see §5aa, log 88)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `page.PlaylistPage`         | `pages/PlaylistPage`      | `/playlist/:id`: one playlist, around `PlaylistDetail`; its Landing is the Playlists tab, `/?tab=playlists` (log 89)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**The folder bridge.** _Browse…_ in Settings' Linked folders card is drawn only when the
desktop shell exposes `window.familyflix.folders` through its preload — Electron's native
folder dialog, the one thing that can hand the renderer a real path. In a browser the
bridge is absent and the page is the typed field alone. The bridge has a second member, `pickOne(): Promise<string | null>` on
`FOLDER_CHANNELS.pickOne` (`'familyflix:folders:pick-one'`): one folder or `null` for a
cancel, behind the Back up dialog's _Browse…_ — named for what it does, since the bridge is
generic; `pick()` is unchanged. With
several library folders, `feat.EnrichmentFlow`'s _Your library folders_ line reads
_`<title folder>`\Images in each library folder_; with one, its own path,
`E:\Movies\<title folder>\Images`.

The gear icon now opens **`page.SettingsPage`** (a full route), not a dropdown — the old
maintenance menu's actions (sync, import, back up) are the Library section there, so tasks
and configuration share one home and the menu scales as settings grow. The browse and genre
headers differ, so each page owns its header rather than sharing a `MainLayout` chrome; in
code, factor the shared bits (the **Wordmark**, never pressable; the gear button) into `layouts/`
as desired.

**The Header end** (log 73, `handoff-header-fit/`): the browse header's three pills and the
Settings button are one unit, 24px apart, never split and never shrunk. It sits at the right
of the first line (the Wordmark, the tabs, the search) while that line can hold it; when it
cannot (below about 1425px since log 89 added the third tab), it moves whole to a second line, right-aligned, 12px below the
first, and the search grows into the room it left. No breakpoint: the header wraps when its
content does not fit. Its padding (16px, 32px) is unchanged; the strip is taller by a line.
In code it is a structure-only box in `MainLayout` around the `headerEnd` slot and the gear.

**The Genre header end** (issue 761): the same fit on the Genre page. The Then pills and Sort
are one unit, 18px apart, never split and never shrunk, at the right of the first line (Back,
the heading, the search) while it holds them; when it cannot, they move whole to a second
line, right-aligned, 12px below. No spacer: the search takes the room at the right of the
first line. In code `GenreLayout` takes a `headerStart` (`GenreSearch`) and a `headerEnd`
(`GenreControls`) and boxes the end.

The Export
dialog (`feat.ExportModal`) renders as an overlay above the current route.

### Content frame (Ultrawide margins)

The household's **Ultrawide margins** (Settings → Display) caps every screen but the
player at the **Content measure**, 1920px, centred — `max-width` plus auto side margins,
no media query, since below the measure the cap is already inert. The page's `bg` shows
through the margins, with no border or shade, and nothing transitions. Off, or before the
setting has been read, the frame is a full-width box that changes nothing.

**The Screen fade** (step 75, §2a) is the frame's: `ffScreen` over `--dur-screen`, on the element its
outlet renders, as a screen mounts. No page knows of it, and the player, outside the frame, has
none.

- **What it caps:** every route — the library, genre, movie, series and season pages, the
  Movie form, Import, Enrichment, Settings and the Codecs page. In code it is one layout
  route in `App` (`ContentFrame` around an `<Outlet />`), so no layout or page knows it exists.
- **Outside it:** the player, `/movie/:id/play` and `/episode/:id/play` — a film fills the
  window whatever the setting says.
- **Overlays:** the Modal's scrim still covers the window, and its card is centred on the
  window, which is the frame's centre. The Back-to-top FAB rides the frame, being absolute
  inside the chrome. The **Snackbar stack** sits at the frame's bottom-right corner on a
  window wider than the measure — `right: max(s5, (100vw − 1920px) / 2 + s5)` — and at the
  window's corner on a narrower one; `bottom` is unchanged.

Routing: `react-router-dom` v6. The prototype's `screen` state enumerates the routes
(`/`, `/genre/:name`, `/genre-less`, each Genre route with `?tab=series` for series, `/movie/:id`, `/movie/:id/play`, `/add`, `/import`, `/settings`,
`/settings/codecs`). The Export
dialog is an overlay rendered above the current route.

---

## 7. Build order (suggested)

1. `tokens/` + `ThemeProvider` + global reset.
2. `primitives/` (8) with tests — pure render + variant snapshots.
3. `components/` (8) — compose primitives; test interaction callbacks.
4. `types/` — movie record + view models.
5. `features/` — wire molecules to feature hooks (data from the Express/SQLite layer).
6. `layouts/` + `pages/` — route composition.
7. Container/store wiring; then the server (`library`, `media`, `import-export`, `db`).

Each component's prototype file is the visual + behavioral reference; match spacing,
radii, interaction states (§2a), and copy exactly.
