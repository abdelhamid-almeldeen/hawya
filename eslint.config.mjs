// Hawya root ESLint configuration.
// Application-level linting lives in apps/web/eslint.config.mjs.
// This file only covers repository tooling files (scripts/*.mjs, root configs).
import js from "@eslint/js";

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/coverage/**",
      "**/dist/**",
      "**/supabase/**",
      "docs/**",
    ],
  },
  js.configs.recommended,
  {
    rules: {
      "no-undef": "off",
    },
  },
];
