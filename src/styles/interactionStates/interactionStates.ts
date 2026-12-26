import { css } from 'styled-components';

/**
 * The **Control** vocabulary (`COMPONENT-SPEC.md` §2a): what every Button,
 * Chip, IconButton and FilterDropdown shares whatever its colours. A Control
 * signals with colour, so its hover stays with the caller; this is the rest —
 * the transition, the press and the keyboard Focus ring.
 *
 * - The transition eases in at `durFast` on `easeOut`.
 * - The press answers in 60ms, always faster than the hover: that asymmetry is
 *   what makes a control feel physical. The one place 60ms is spelled.
 * - The press is written at doubled specificity (`&&`). A press is always also
 *   a hover, so it has to win against any hover that writes `transform` —
 *   the caller's own, and a `styled()` extension's, which would otherwise rank
 *   equal and come later. A caller whose press differs writes it at the same
 *   doubled rank.
 * - The ring is a 3px shadow rather than an outline, so it follows the
 *   control's radius, and it is drawn under `:focus-visible` only — a click
 *   draws none.
 *
 * Every state is guarded by `:not(:disabled)` rather than `:enabled`, which an
 * anchor never matches — a Button's link face presses like its button face.
 */
export function controlStates(pressTransform: string) {
  return css`
    transition:
      background ${({ theme }) => theme.motion.durFast}
        ${({ theme }) => theme.motion.easeOut},
      border-color ${({ theme }) => theme.motion.durFast}
        ${({ theme }) => theme.motion.easeOut},
      color ${({ theme }) => theme.motion.durFast}
        ${({ theme }) => theme.motion.easeOut},
      transform ${({ theme }) => theme.motion.durFast}
        ${({ theme }) => theme.motion.easeOut},
      box-shadow ${({ theme }) => theme.motion.durFast}
        ${({ theme }) => theme.motion.easeOut};

    &&:active:not(:disabled) {
      transform: ${pressTransform};
      transition-duration: 60ms;
    }

    &:focus-visible {
      outline: none;
      box-shadow: 0 0 0 3px ${({ theme }) => theme.colors.focusRing};
    }
  `;
}

/**
 * The Card vocabulary's keyboard outline, on the focusable root: a 2px `focusRing`
 * outline 4px clear of the artwork, under `:focus-visible` only. The radius is
 * the caller's — the outline follows whatever the root rounds to.
 */
export const cardFocus = css`
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 4px;
  }
`;

/**
 * The **Row card** vocabulary: a Card as wide as its page, the **Episode row**
 * and the **Playlist item row**. It answers with its shadow and its edge, never
 * its fill, and never moves, so it declares no `transform`. The press returns
 * it to the resting shadow, and is written last because a press is also a
 * hover. It carries the keyboard outline, as `cardRoot` does.
 */
export const rowCard = css`
  ${cardFocus}

  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  transition:
    box-shadow ${({ theme }) => theme.motion.durHover}
      ${({ theme }) => theme.motion.easeOut},
    border-color ${({ theme }) => theme.motion.durHover}
      ${({ theme }) => theme.motion.easeOut};

  &:hover {
    box-shadow: 0 14px 34px rgba(0, 0, 0, 0.5);
    border-color: ${({ theme }) => theme.colors.accentLine};
  }

  &:active {
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
    transition-duration: ${({ theme }) => theme.motion.durInstant};
  }
`;

/** A card's root, as the fragments below name it: any styled component. */
interface CardRoot {
  styledComponentId: string;
}

/** The root pointed at, or reached by the keyboard. */
const raised = ({ styledComponentId: id }: CardRoot) =>
  `.${id}:hover &, .${id}:focus-visible &`;

/**
 * The **Card** vocabulary's root (`.ff-card` in `docs/handoff/tokens.css`):
 * what is pointed at, focused and pressed. The frame and the art answer it, so
 * a pointer on the title under a poster grows the poster too. It carries the
 * keyboard outline, and is drawn over its neighbours while it is raised.
 *
 * At rest it has a layer already: one that came with the hover would lay the
 * whole grid out again under each card the pointer passes (issue #908).
 */
export const cardRoot = css`
  position: relative;
  z-index: 0;
  -webkit-tap-highlight-color: transparent;

  ${cardFocus}

  @media (hover: hover) {
    &:hover,
    &:focus-visible {
      z-index: 2;
    }
  }
`;

/**
 * A card's frame at rest, its sheen unlit. Its `scale(1)` draws nothing: a
 * transform that came with the hover would cost the same layout as the root's
 * layer.
 */
const cardFrameRest = css`
  transform: scale(1);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  transition:
    transform ${({ theme }) => theme.motion.durHover}
      ${({ theme }) => theme.motion.easeOut},
    box-shadow ${({ theme }) => theme.motion.durHover}
      ${({ theme }) => theme.motion.easeOut};
  backface-visibility: hidden;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    opacity: 0;
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.09) 0%,
      rgba(255, 255, 255, 0) 45%
    );
    transition: opacity ${({ theme }) => theme.motion.durHover}
      ${({ theme }) => theme.motion.easeOut};
  }
`;

/**
 * The frame of the card rooted at `root`: it grows under a sheen, a deeper
 * shadow and an accent ring where the pointer can hover, and sinks under any
 * press, which is written last because a press is also a hover. Under reduced
 * motion it neither grows nor sinks; the shadow and the sheen still change.
 */
export const cardFrame = (root: CardRoot) => css`
  ${cardFrameRest}

  @media (hover: hover) {
    ${raised(root)} {
      box-shadow:
        0 24px 48px -12px rgba(0, 0, 0, 0.75),
        0 0 0 1px ${({ theme }) => theme.colors.accentLine};

      &::after {
        opacity: 1;
      }
    }
  }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    ${raised(root)} {
      transform: scale(1.035);
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .${root.styledComponentId}:active & {
      transform: scale(0.985);
      transition-duration: ${({ theme }) => theme.motion.durInstant};
    }
  }
`;

/**
 * The frame of a card in an edit mode (`.ff-card--still`): it stands still, and
 * takes no pointer, while its round button answers. In place of `cardFrame`,
 * whose hover is left out rather than only starved of the pointer: hovering the
 * button, which takes one, is also a hover on the card around it.
 */
export const cardStill = css`
  pointer-events: none;
  ${cardFrameRest}
`;

/**
 * The art inside that frame, which zooms slower than the frame grows: the one
 * place 600ms is spelled. A **Season card** leaves it out.
 */
export const cardArt = (root: CardRoot) => css`
  transition: transform 600ms ${({ theme }) => theme.motion.easeOut};

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    ${raised(root)} {
      transform: scale(1.07);
    }
  }
`;
