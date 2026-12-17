import type { KeyboardEvent } from 'react';

import { Box } from './Checkbox.styles';

export interface CheckboxProps {
  /** Ticked, unticked, or `'mixed'`: some of what it stands for ticked. */
  checked: boolean | 'mixed';
  /** The accessible name. Draws no visible text. */
  label: string;
  /** What a press does. Never called while disabled. */
  onChange: () => void;
  disabled?: boolean;
  /**
   * Its place in the Tab order, for a tick inside a roving-focus widget
   * (`-1` while its row isn't the one Tab stop). Omitted, the button's own.
   */
  tabIndex?: number;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

/**
 * The tri-state tick from `prim.Checkbox.dc.html`: a real
 * `<button role="checkbox">` whose `aria-checked` reads `true`, `false` or
 * `mixed`, drawing a check when on and a dash when mixed.
 */
export function Checkbox({
  checked,
  label,
  onChange,
  disabled = false,
  tabIndex,
  onKeyDown,
}: CheckboxProps) {
  return (
    <Box
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      tabIndex={tabIndex}
      $filled={checked !== false}
      onClick={onChange}
      onKeyDown={onKeyDown}
    >
      {checked === true ? (
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{ display: 'block' }}
        >
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
      {checked === 'mixed' ? (
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{ display: 'block' }}
        >
          <path
            d="M6 12h12"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      ) : null}
    </Box>
  );
}
