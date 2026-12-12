import { createBaseEslintConfig } from './packages/config/eslint-base.mjs';

export default createBaseEslintConfig({
  ignores: [
    'apps/web/**',
    'apps/mobile/**',
    'docs/design/preview/**',
    '.agent/**',
    '.agents/**',
    '.impeccable/**',
  ],
});
