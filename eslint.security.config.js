// Focused, dependency-free security-oriented rules from the installed ESLint.
// This complements normal lint and dependency auditing; it is not a full SAST review.
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['dist', 'node_modules', '**/node_modules']),
  {
    files: ['src/**/*.{js,jsx}', 'server/**/*.{js,cjs}'],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-proto': 'error',
      'no-extend-native': 'error',
    },
  },
  {
    files: ['server/**/*.js', 'server/**/*.cjs'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
        message: 'Use node:crypto for server-side random values.',
      }],
    },
  },
]);
