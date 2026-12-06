import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // schema.d.ts se genera con npm run api:types desde el contrato del backend.
  {
    ignores: [
      'dist/',
      'coverage/',
      'node_modules/',
      'src/api/schema.d.ts',
      '.backend/',
      'playwright-report/',
      'test-results/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: { allowDefaultProject: ['*.config.js', 'scripts/*.mjs', 'public/*.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      eqeqeq: ['error', 'always'],
      'no-console': 'error',
    },
  },
  {
    files: ['**/*.tsx'],
    extends: [
      jsxA11y.flatConfigs.strict,
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    rules: {
      // Nunca se inyecta texto como HTML (constitución, principio I).
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'No se permite dangerouslySetInnerHTML (riesgo de XSS).',
        },
        // Todo el texto visible pasa por i18next (castellano, valenciano e inglés).
        {
          selector: 'JSXText[value=/[^\\s]/]',
          message: 'Texto literal en un componente: usa t() de react-i18next.',
        },
        {
          selector:
            'JSXAttribute[name.name=/^(aria-label|aria-description|title|alt|placeholder)$/] > Literal',
          message: 'Texto literal en un atributo: usa t() de react-i18next.',
        },
      ],
    },
  },
  {
    // eslint-plugin-jsx-a11y no publica tipos: en la configuración no se comprueban.
    // public/theme.js se sirve tal cual (sin compilar), así que tampoco tiene tipos.
    files: ['*.config.js', 'scripts/*.mjs', 'public/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['scripts/**'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tests/**'],
    languageOptions: { globals: globals.node },
  },
  {
    // Los tests escriben texto de ejemplo a propósito: solo se mantiene la regla de XSS.
    files: ['tests/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'No se permite dangerouslySetInnerHTML (riesgo de XSS).',
        },
      ],
    },
  },
  prettier,
);
