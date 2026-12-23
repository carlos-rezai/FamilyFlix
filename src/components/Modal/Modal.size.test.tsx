import { useRef } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { Modal, type ModalProps } from '@/components';
import { theme } from '@/styles/theme';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';

/**
 * 89, Playlists, Phase 2 (issue #837): `Modal`'s `wide` becomes `size`, and
 * `initialFocus` names what focus lands on as the card opens. Without either,
 * `Modal` is as it was: 520px, with focus on the card.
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

type Size = Pick<ModalProps, 'size'>;

const dialog = () => screen.getByRole('dialog', { name: 'New playlist' });

describe('Modal: size', () => {
  it.each<[NonNullable<ModalProps['size']>, string]>([
    ['narrow', '440px'],
    ['default', '520px'],
    ['wide', '600px'],
    ['picker', '680px'],
  ])('draws a %s card %s wide', (size, width) => {
    render(<Host size={size} />);

    expect(resolvedStyle(dialog()).width).toBe(width);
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
