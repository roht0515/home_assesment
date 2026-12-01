import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';

export default tseslint.config(
  { ignores: ['node_modules/', 'playwright-report/', 'test-results/', 'newman/'] },
  ...tseslint.configs.recommended,
  {
    files: ['playwright/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-focused-test': 'error',
      'playwright/no-page-pause': 'error',
      'playwright/expect-expect': ['warn', { assertFunctionNames: ['expect*', '*.expect*'] }],
      // False positive: flags Page Object methods named fill()/submit() as raw page calls.
      'playwright/prefer-locator': 'off',
    },
  },
);
