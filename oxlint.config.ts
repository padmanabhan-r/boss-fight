import convex from '@convex-dev/eslint-plugin'
import { defineConfig } from 'oxlint'

// Oxlint's own checks everywhere, and Convex's recommended rules on the backend.
export default defineConfig({
  jsPlugins: ['@convex-dev/eslint-plugin'],
  ignorePatterns: ['convex/_generated', 'dist', 'public', 'assets'],
  overrides: [{ files: ['**/convex/**/*.ts'], rules: convex.configs.recommended[0].rules }],
})
