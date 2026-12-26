// @vitest-environment node
//
// Issue #913: what runs ESLint, and over what. `npm run lint` passes over the
// whole tree, warnings and all, and never reads the packaged output; the commit
// hook lints what is committed; the release workflow lints everything. The rule
// itself is `pageLayout`'s suite.
//
// Both commands are run as their files spell them, with Node by path and no
// shell (CLAUDE.md, "never npx").

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, matchesGlob } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const read = (path: string): string => readFileSync(join(root, path), 'utf8');

/** ESLint's entry point, as a command runs it without a shim or `npx`. */
const ESLINT = 'node node_modules/eslint/bin/eslint.js';

/** A whole tree takes ESLint about 15 seconds alone, more beside other suites. */
const WHOLE_TREE_MS = 180_000;

/** Run one of the repo's `node …` commands from its root. */
function run(command: string, more: string[] = [], input = '') {
  const [, ...args] = command.split(' ');
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [...args, ...more],
    { cwd: root, encoding: 'utf8', input, shell: false }
  );
  return { status, output: `${stdout}${stderr}` };
}

describe('npm run lint', () => {
  const { scripts } = JSON.parse(read('package.json')) as {
    scripts: Record<string, string | undefined>;
  };

  it(
    'passes over the whole tree, whose warnings do not fail it',
    () => {
      const lint = scripts.lint ?? '';
      expect(lint).toBe(`${ESLINT} .`);

      const { status, output } = run(lint);

      expect(status, output.slice(-4000)).toBe(0);
    },
    WHOLE_TREE_MS
  );

  it('ignores the packaged output', async () => {
    const eslint = new ESLint({ cwd: root });

    expect(
      await eslint.isPathIgnored(
        join(root, 'release/win-unpacked/resources/app/main.js')
      )
    ).toBe(true);
  });
});

describe('the commit hook', () => {
  /** What lint-staged runs on a committed file of this name. */
  function commandsFor(name: string): string[] {
    const staged = JSON.parse(read('.lintstagedrc')) as Record<
      string,
      string | string[]
    >;
    return Object.entries(staged)
      .filter(([pattern]) => matchesGlob(name, pattern))
      .flatMap(([, commands]) => commands);
  }

  /** The hook's own lint of a file, its source given on standard input. */
  function lintCommitted(source: string) {
    const lint = commandsFor('Screen.styles.ts').find((command) =>
      command.startsWith(ESLINT)
    );
    expect(lint, 'no ESLint command in .lintstagedrc').toBeDefined();
    return run(
      lint ?? '',
      ['--stdin', '--stdin-filename', 'src/pages/Screen/Screen.styles.ts'],
      source
    );
  }

  const screen = (cssText: string): string =>
    `import styled from 'styled-components';\n\nexport const Screen = styled.div\`\n  ${cssText}\n\`;\n`;

  it.each(['Screen.styles.ts', 'Screen.tsx', 'packageApp.mjs'])(
    'lints a committed %s',
    (name) => {
      expect(commandsFor(name)).toContainEqual(expect.stringContaining(ESLINT));
    }
  );

  it('refuses a screen that sets its own page width', () => {
    const { status, output } = lintCommitted(screen('max-width: 960px;'));

    expect(output).toContain('familyflix/page-layout');
    expect(status).toBe(1);
  });

  it('takes a screen that sets none', () => {
    const { status, output } = lintCommitted(screen('display: flex;'));

    expect(status, output).toBe(0);
  });
});

describe('the release workflow', () => {
  it('lints everything before it packages', () => {
    const steps = Array.from(
      read('.github/workflows/release.yml').matchAll(/^\s+run: (.+)$/gm),
      ([, command]) => command.trim()
    );
    const lint = steps.findIndex((command) =>
      ['npm run lint', `${ESLINT} .`].includes(command)
    );
    const packaged = steps.findIndex((command) =>
      command.includes('packageApp.mjs')
    );

    expect(lint).toBeGreaterThan(-1);
    expect(lint).toBeLessThan(packaged);
  });
});
