import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores([
    '**/.env*',
    '**/.env*/**',
    '**/.agents/**',
    '**/.codex*/**',
    '**/.hallmark/**',
    '**/.vercel/**',
    '**/graphify-out/**',
    '**/coverage/**',
    '**/android/.gradle/**',
    '**/android/**/build/**',
    '**/dist/**',
    '**/test-results/**',
    '**/playwright-report/**',
  ]),
  {
    files: ['**/*.{js,cjs,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  { files: ['**/*.{ts,tsx}'], extends: [js.configs.recommended, tseslint.configs.recommended] },
  prettier,
])
