import type { Ref } from 'react';
import { Link } from 'react-router-dom';

import type { BusyPhase } from '@/types';
import { PlayIcon } from '../Icon/PlayIcon';
import {
  BusyLabel,
  LabelCell,
  LabelLayer,
  Root,
  type ButtonVariant,
  type ButtonSize,
} from './Button.styles';

/** Everything both forms share — the whole of what the control looks like. */
interface ButtonFace {
  /**
   * The button's visible text, and its accessible name unless `ariaLabel`
   * is given.
   */
  label: string;
  /**
   * The accessible name, for a control whose visible label is shorter than
   * what it does: a Review group's _Skip all_ is `Skip all for <title>`.
   */
  ariaLabel?: string;
  /** primary = accent fill; secondary/danger = bordered; ghost = text-only. */
  variant?: ButtonVariant;
  /** sm = 40px / radius-sm; md = 50px / radius-md; lg = 58px / pill. */
  size?: ButtonSize;
  /** Optional leading glyph. */
  icon?: 'none' | 'play';
  /** Stretch to fill the container instead of hugging the label. */
  fullWidth?: boolean;
  /**
   * Set by `styled(Button)`, which is how each call site adds its own chrome
   * — its placement in a row, say — without a prop for it here.
   */
  className?: string;
}

/**
 * Two forms, one face. A destination makes it a link; a handler makes it a
 * button. The union rather than a flat set of optionals, because the two do not
 * mix: a link cannot be disabled, and a button cannot be middle-clicked into a
 * new window, so a `Button` that claimed both would be lying about one of them.
 */
export type ButtonProps =
  | (ButtonFace & {
      /**
       * Renders a router `Link` to this route instead of a button. For controls
       * that are genuinely navigations — the parent can middle-click them, and
       * assistive technology announces a link rather than a button.
       */
      to: string;
      disabled?: never;
      onClick?: never;
      busy?: never;
      busyLabel?: never;
      ref?: never;
    })
  | (ButtonFace & {
      to?: never;
      /** Muted fill, no hover, and out of the tab order. */
      disabled?: boolean;
      onClick?: () => void;
      /**
       * The **Busy phase** of the work this button started. `waiting` locks
       * it on its idle label and face; `shown` reads `busyLabel` with a shine.
       */
      busy?: BusyPhase;
      /**
       * The _-ing_ form: _Saving…_, _Adding…_. Laid out with the label in one
       * cell, so the button is as wide as the wider of the two at every
       * phase; drawn once `shown`, with a shine.
       */
      busyLabel?: string;
      /** For a caller that hands the button focus. */
      ref?: Ref<HTMLButtonElement>;
    });

/**
 * The app's text button — four variants across two sizes, with an optional
 * leading play glyph. Presentational: it renders a label and either emits
 * `onClick` or navigates to `to`.
 *
 * Built to the full COMPONENT-SPEC surface rather than to its first caller.
 * MovieForm (Save/Cancel), MoviePage (Play), SettingsPage (Update/Check),
 * ImportFlow (Start/Cancel/Finish) and BackupModal (Back up/Cancel/Done) between
 * them use every variant, size, and boolean here.
 */
export function Button({
  label,
  variant = 'primary',
  size = 'md',
  icon = 'none',
  fullWidth = false,
  ariaLabel,
  className,
  ...form
}: ButtonProps) {
  const busy = form.busy ?? 'idle';
  const isBusy = busy !== 'idle';
  const shown = busy === 'shown';

  const face = {
    className,
    'aria-label': ariaLabel,
    $variant: variant,
    $size: size,
    $fullWidth: fullWidth,
  } as const;

  // The glyph is decorative — the label already says "Play", so `IconBase`
  // marks it aria-hidden and the accessible name stays the label alone.
  const glyph = icon === 'play' ? <PlayIcon /> : null;

  if (form.to !== undefined) {
    return (
      <Root as={Link} to={form.to} {...face}>
        {glyph}
        {label}
      </Root>
    );
  }

  // Busy: locked, so `onClick` cannot fire, but on the variant's own face.
  return (
    <Root
      ref={form.ref}
      type="button"
      {...face}
      $busy={isBusy}
      disabled={isBusy || (form.disabled ?? false)}
      aria-busy={isBusy ? 'true' : undefined}
      onClick={isBusy ? undefined : form.onClick}
    >
      {glyph}
      {form.busyLabel !== undefined ? (
        // Both labels laid out in one cell, so the button is always as wide
        // as the wider; the one not drawn is hidden, from sight and from
        // assistive technology alike, and nothing is measured.
        <LabelCell>
          <LabelLayer $hidden={shown}>{label}</LabelLayer>
          <BusyLabel aria-live="polite" $hidden={!shown} $shine={shown}>
            {form.busyLabel}
          </BusyLabel>
        </LabelCell>
      ) : isBusy ? (
        <BusyLabel aria-live="polite" $hidden={false} $shine={shown}>
          {label}
        </BusyLabel>
      ) : (
        label
      )}
    </Root>
  );
}
