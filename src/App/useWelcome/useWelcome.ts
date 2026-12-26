import { createContext, useContext, type RefCallback } from 'react';

/**
 * What `MainLayout`'s `LogoMark` and the **Content frame** take from the
 * welcome.
 */
export interface WelcomeApi {
  /**
   * Receives the header wordmark: its mounting is what makes the home
   * **Ready**.
   */
  wordmarkRef: RefCallback<HTMLElement>;
  /** Whether the header wordmark is held `visibility: hidden` under the splash. */
  wordmarkHidden: boolean;
  /**
   * Whether the screen on show is the home the welcome opened, which the
   * **Home layer** fades in: true until that screen is left, so its own
   * **Screen fade** never plays, not even late.
   */
  fadesScreen: boolean;
}

/**
 * Outside a welcome: a ref that does nothing, a wordmark always shown, and no
 * screen faded in for its caller.
 */
const NO_WELCOME: WelcomeApi = {
  wordmarkRef: () => undefined,
  wordmarkHidden: false,
  fadesScreen: false,
};

/**
 * The context object, owned here rather than by the provider so the
 * dependency runs one way, provider to hook, as `useSnackbar`'s does.
 */
export const WelcomeContext = createContext<WelcomeApi>(NO_WELCOME);

/**
 * `{ wordmarkRef, wordmarkHidden, fadesScreen }` off the `WelcomeProvider`.
 * Outside one (the chrome mounted alone, in a test) it answers a no-op ref and
 * `false` twice, so the wordmark shows and every screen has its own fade: the
 * welcome is an addition, never a requirement.
 */
export function useWelcome(): WelcomeApi {
  return useContext(WelcomeContext);
}
