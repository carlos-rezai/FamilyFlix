/** A prerequisite the built app needs and the repo root does not hold. */
export interface MissingPrerequisite {
  /** Where it should be. */
  path: string;
  /** Its name, as the message opens. */
  what: string;
  /** The command that fetches it. */
  command: string;
  /** What to print: the name, the path and the command. */
  message: string;
}

/** The prerequisites `root` does not hold, in order. */
export function missingPrerequisites(root: string): MissingPrerequisite[];
