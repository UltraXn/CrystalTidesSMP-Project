import baseConfig from './packages/eslint-config/base.js';

/** @type {import('eslint').Linter.Config[]} */
export default [
  {
    ignores: [
      'apps/launcher/**',
      'apps/launcher-lite/**',
      '**/dist/**',
      '**/node_modules/**',
      '**/src-tauri/target/**',
      '**/build/**',
      '**/target/**',
      '**/*.md',
      'crystaltides.tar.gz',
    ],
  },
  ...baseConfig,
];
