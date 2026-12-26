import { createHash } from 'node:crypto';

/** Long enough that no two Problems of one library ever share an id. */
const ID_LENGTH = 32;

/**
 * A **Problem**'s id, made from its kind and what it is `about` (a path, or
 * the id of the title it names), so one still true after the next run keeps
 * its id.
 */
export const problemIdOf = (kind: string, about: string): string =>
  createHash('sha256')
    .update(JSON.stringify([kind, about]))
    .digest('hex')
    .slice(0, ID_LENGTH);
