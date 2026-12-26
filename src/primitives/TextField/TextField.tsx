import type { KeyboardEvent, ReactNode, Ref } from 'react';

import { Field, IconSlot, Input } from './TextField.styles';

/** The prototype's own box height — what the search bar is drawn at. */
const DEFAULT_HEIGHT = 46;

export interface TextFieldProps {
  /** The text shown — the field is controlled by whoever holds the value. */
  value: string;
  placeholder?: string;
  /**
   * The leading glyph, handed in as a slot rather than picked by name. Icons
   * are atoms of their own (COMPONENT-SPEC §3a), so a caller that needs a
   * different one never widens this primitive.
   */
  icon?: ReactNode;
  /**
   * How tall the box is, in pixels — the prototype's own 46 unless a caller
   * asks otherwise. The **Movie form** asks for 48.
   */
  height?: number;
  /**
   * Whether the box is a pill. `true` is the prototype's default and the search
   * bar's shape; `false` is the soft corner the **Movie form**'s fields wear.
   */
  rounded?: boolean;
  /**
   * Whether the text is set on the mono face at 14px rather than the sans face
   * at 16. A path is a path: the **Setup step**'s two fields ask for it, and
   * nothing else does.
   */
  mono?: boolean;
  /** On the second background, for a field drawn on a card of its own fill. */
  sunken?: boolean;
  /** What was typed was refused: `aria-invalid`, over a danger border. */
  invalid?: boolean;
  /** The id of the line that says why, or what the field is for. */
  describedBy?: string;
  /** The input's id, for a visible `<label>`. */
  id?: string;
  /** Enter in the field, for one that is sent without a form around it. */
  onEnter?: () => void;
  /** Reports the new text, already unwrapped from the change event. */
  onChange: (value: string) => void;
  /**
   * What the field announces as. Required, not optional: an icon-led field has
   * no visible caption, so without a name it reads as "edit text" and nothing
   * more — and a required prop is the only way that cannot be forgotten.
   */
  'aria-label': string;
  /** The input itself, for a caller that puts focus on it. */
  ref?: Ref<HTMLInputElement>;
}

/**
 * The text input from `prim.TextField.dc.html`: a pill box, an optional leading
 * glyph, and a chrome-less input. No business logic and no state of its own —
 * it draws the value it is handed and says what was typed.
 *
 * `height` and `rounded` are the prototype's own two box props, defaulted to
 * the prototype's own values: a caller that asks for neither — `SearchBar` —
 * is drawn exactly as it was before they existed.
 *
 * `mono` is the last of the prototype's props, and the `sheet` / `folder`
 * glyphs the last two icon atoms — both arrived with ImportFlow, the caller
 * that needed them, and both default off so every earlier caller is unchanged.
 */
export function TextField({
  value,
  placeholder,
  icon,
  height = DEFAULT_HEIGHT,
  rounded = true,
  mono = false,
  sunken = false,
  invalid = false,
  describedBy,
  id,
  onEnter,
  onChange,
  'aria-label': ariaLabel,
  ref,
}: TextFieldProps) {
  const onKeyDown =
    onEnter === undefined
      ? undefined
      : (event: KeyboardEvent) => {
          if (event.key === 'Enter') onEnter();
        };

  return (
    <Field
      $hasIcon={Boolean(icon)}
      $height={height}
      $rounded={rounded}
      $sunken={sunken}
      $invalid={invalid}
    >
      {/* Decorative: the icon atom hides itself from the accessibility tree
          unless it is given a title, so the field's name stays the label. */}
      {icon ? <IconSlot>{icon}</IconSlot> : null}
      <Input
        ref={ref}
        id={id}
        $mono={mono}
        $sunken={sunken}
        type="text"
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        spellCheck={mono ? false : undefined}
        onKeyDown={onKeyDown}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
