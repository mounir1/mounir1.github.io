import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "@typescript-eslint/no-unused-vars": "off",
      // Firebase Firestore returns dynamic DocumentData; typing every admin
      // tab strictly would require a generated schema layer (see ROADMAP).
      // Keep the rule visible (warn) so the debt is tracked, but non-blocking
      // so CI stays green. Targeted files use `unknown` where safe.
      "@typescript-eslint/no-explicit-any": "warn",
      // react-hooks v7 compiler-backed rules — all pre-existing violations
      // refactored (lazy state init, useSyncExternalStore, render-phase
      // adjustments, async-fetch effects with justified suppressions).
      // Enforced as errors so regressions block CI.
      "react-hooks/set-state-in-effect": "error",
      "react-hooks/purity": "error",
    },
  },
  {
    // shadcn primitives export their cva variants next to the component, and
    // skill-icons is an icon lookup module: neither is an HMR boundary worth
    // splitting, so the fast-refresh rule is noise here.
    files: ["src/components/ui/**/*.tsx", "src/lib/skill-icons.tsx"],
    rules: { "react-refresh/only-export-components": "off" },
  }
);
