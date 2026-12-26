import nx from '@nx/eslint-plugin';
import { pageLayout } from './eslint-rules/pageLayout/pageLayout.ts';

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: [
      '**/dist',
      '**/out-tsc',
      '**/vite.config.*.timestamp*',
      '**/vitest.config.*.timestamp*',
      // The design handoff is a prototype we read, never a source we own — its
      // vendored `support.js` is the only thing in the repo `eslint .` has ever
      // failed on, and correcting it would edit the visual source of truth.
      'docs/handoff',
      // The packaged app: built files, thousands of errors between them.
      'release',
    ],
  },
  {
    files: [
      '**/*.ts',
      '**/*.tsx',
      '**/*.cts',
      '**/*.mts',
      '**/*.js',
      '**/*.jsx',
      '**/*.cjs',
      '**/*.mjs',
    ],
    // Override or add rules here
    rules: {},
  },
  ...nx.configs['flat/react'],
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    // Override or add rules here
    rules: {},
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    plugins: { familyflix: { rules: { 'page-layout': pageLayout } } },
    rules: { 'familyflix/page-layout': 'error' },
  },
];
