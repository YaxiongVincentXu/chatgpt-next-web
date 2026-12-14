import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import prettier from "eslint-config-prettier";

export default defineConfig([
  ...next,
  prettier,
  // Surface compiler migration recommendations in the existing UI separately
  // from errors in the Rules of Hooks. This build uses React without the compiler.
  {
    files: ["app/components/**/*.tsx"],
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/serviceWorker.js",
    "app/mcp/*.json",
  ]),
]);
