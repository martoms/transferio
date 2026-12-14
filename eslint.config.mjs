import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import globals from 'globals'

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
    '**/dist/**',
    '**/test-results/**',
    '**/playwright-report/**',
  ]),
  {
    files: ['**/*.{js,cjs,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  prettier,
])
