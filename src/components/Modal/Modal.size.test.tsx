import { useRef } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { Modal, type ModalProps } from '@/components';
import { theme } from '@/styles/theme';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { gutterAround } from '@/test-support/scrollerAround/scrollerAround';

/**
 * 89, Playlists, Phase 2 (issue #837): `Modal`'s `wide` becomes `size`, and
 * `initialFocus` names what focus lands on as the card opens. Without either,
 * `Modal` is as it was: 520px, with focus on the card. Issue #849: `role` makes
 * it an `alertdialog`. 94, Library sync (issue #912): `wide` and `picker` are
 * both 640px, the one dialog measure.
 */

function Host({ focusField, ...props }: { focusField?: boolean } & Size) {
  const field = useRef<HTMLInputElement>(null);

  return (
    <ThemeProvider theme={theme}>
      <Modal
        open
        bare
        title="New playlist"
        onClose={() => undefined}
        initialFocus={focusField ? field : undefined}
        {...props}
      >
        <button type="button">First</button>
        <input ref={field} aria-label="Name" />
      </Modal>
    </ThemeProvider>
  );
}

type Size = Pick<ModalProps, 'size' | 'role'>;

const dialog = () => screen.getByRole('dialog', { name: 'New playlist' });

describe('Modal: size', () => {
  it.each<[NonNullable<ModalProps['size']>, string]>([
    ['narrow', '440px'],
    ['default', '520px'],
    ['wide', '640px'],
    ['picker', '640px'],
  ])('draws a %s card %s wide', (size, width) => {
    render(<Host size={size} />);

    expect(resolvedStyle(dialog()).width).toBe(width);
  });

  it('draws a picker card 620px high, or as high as the window allows', () => {
    render(<Host size="picker" />);

    const { height, 'max-height': maxHeight } = resolvedStyle(dialog());
    expect(height).toBe('620px');
    expect(maxHeight).toBe('100%');
  });

  it('keeps a wide card’s gutter, the one that scrolls whole', () => {
    render(<Host size="wide" />);

    expect(gutterAround(dialog())).toBe('stable');
  });

  it('draws the default card when no size is given', () => {
    render(<Host />);

    expect(resolvedStyle(dialog()).width).toBe('520px');
  });
});

describe('Modal: initialFocus', () => {
  it('puts focus on the element named as the card opens', () => {
    render(<Host focusField />);

    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'Name' })
    );
  });

  it('puts focus on the card when none is named', () => {
    render(<Host size="narrow" />);

    expect(document.activeElement).toBe(dialog());
  });
});

describe('Modal: role', () => {
  it('is an alertdialog when asked to be, still modal and named', () => {
    render(<Host role="alertdialog" />);

    const card = screen.getByRole('alertdialog', { name: 'New playlist' });
    expect(card.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(card);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is a dialog otherwise', () => {
    render(<Host />);

    expect(dialog()).toBeDefined();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
