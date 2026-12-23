/**
 * Keeps the click a press is about to become from everything on the page, its
 * default included. Called on the press's `pointerdown`; a press that never
 * becomes a click, a drag, is given up at the next press or key, whose own
 * click is untouched.
 */
export function swallowNextClick() {
  const waiting = new AbortController();
  const options = { capture: true, signal: waiting.signal };
  const giveUp = () => waiting.abort();

  window.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      giveUp();
    },
    options
  );
  window.addEventListener('pointerdown', giveUp, options);
  window.addEventListener('keydown', giveUp, options);
}
