import { baseConfig } from '../../packages/config/eslint/base.mjs';

export default [
  ...baseConfig,
  {
    ignores: ['dist/**', 'prisma/generated/**'],
  },
];
