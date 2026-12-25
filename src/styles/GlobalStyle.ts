import { createGlobalStyle } from 'styled-components';

/**
 * Global reset + app chrome — the code-side of the `:root`/`*` blocks and
 * keyframes in `docs/handoff/tokens.css`. Sets the dark cinematic background,
 * normalizes box-sizing, styles the scrollbar, and registers the shared
 * keyframes the primitives animate against. (The brand fonts are loaded via a
 * `<link>` in `index.html` — `@import` inside `createGlobalStyle` is
 * unsupported by styled-components' production CSSOM path.)
 */
export const GlobalStyle = createGlobalStyle`
  * {
    box-sizing: border-box;
  }

  /*
   * The document never scrolls: every route owns its own 100vh scroller, so
   * anything that escaped one would otherwise stretch the document and draw a
   * second scrollbar beside the screen's own (#317).
   */
  html,
  body,
  #root {
    height: 100%;
    overflow: hidden;
  }

  body {
    margin: 0;
    background: ${({ theme }) => theme.colors.bg};
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.fonts.sans};
    -webkit-font-smoothing: antialiased;
  }

  ::-webkit-scrollbar {
    height: 10px;
    width: 10px;
  }
  ::-webkit-scrollbar-thumb {
    background: ${({ theme }) => theme.colors.surface3};
    border-radius: 99px;
    border: 2px solid ${({ theme }) => theme.colors.bg};
  }
  ::-webkit-scrollbar-track {
    background: transparent;
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-delay: 0s !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }

  @keyframes ffScreen {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes ffFade {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes ffFadeOut {
    from { opacity: 1; }
    to { opacity: 0; }
  }
  @keyframes ffPop {
    from { opacity: 0; transform: translateY(12px) scale(0.97); }
    to { opacity: 1; transform: none; }
  }
  @keyframes ffPopOut {
    from { opacity: 1; transform: none; }
    to { opacity: 0; transform: translateY(12px) scale(0.97); }
  }
  @keyframes ffMenu {
    from { opacity: 0; transform: translateY(-6px) scale(0.97); }
    to { opacity: 1; transform: none; }
  }
  @keyframes ffMenuOut {
    from { opacity: 1; transform: none; }
    to { opacity: 0; transform: translateY(-6px) scale(0.97); }
  }
  @keyframes ffSpin {
    to { transform: rotate(360deg); }
  }
  @keyframes ffBar {
    from { background-position: 0 0; }
    to { background-position: 32px 0; }
  }
  @keyframes ffSnackIn {
    from { opacity: 0; transform: translateY(14px); }
    to { opacity: 1; transform: none; }
  }
  @keyframes ffSnackOut {
    from { opacity: 1; transform: none; }
    to { opacity: 0; transform: translateY(14px); }
  }
  @keyframes ffIndeterminate {
    0% { left: -40%; width: 40%; }
    50% { width: 58%; }
    100% { left: 100%; width: 40%; }
  }
`;
