const EVENT = 'familyflix:tmdb-key-saved';

/** Say that a TMDB key was just stored, to whoever draws from there being one. */
export function announceTmdbKeySaved(): void {
  window.dispatchEvent(new Event(EVENT));
}

/** Hear of each key stored, until the answer is called. */
export function onTmdbKeySaved(heard: () => void): () => void {
  window.addEventListener(EVENT, heard);
  return () => window.removeEventListener(EVENT, heard);
}
