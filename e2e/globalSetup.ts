import { missingPrerequisites } from './test-support/prerequisites/prerequisites.mjs';
import { repoRoot } from './test-support/specSandbox/specSandbox';

/**
 * Playwright's global setup: refuses the run, naming the command to run, when
 * the built app could not start or play. The prerequisites are fetched, never
 * built. `e2e/scripts/runE2e.mjs` reads the same list before it builds; this
 * check covers a Playwright run started any other way.
 */
export default function globalSetup(): void {
  const missing = missingPrerequisites(repoRoot);
  if (missing.length > 0) {
    throw new Error(missing.map(({ message }) => message).join('\n'));
  }
}
