// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";

// Engine code (rules, sim, rules data) must stay pure and must not hold hard-coded figures.
// See AGENTS.md, docs/rules-engine.md and docs/decisions/0003-money-representation.md.
const engineFiles = ["packages/*/src/**/*.ts", "packages/rules/data/**/*.ts"];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/",
      ".pnpm-store/",
      "**/dist/",
      "**/coverage/",
      "apps/**/.next/",
      "apps/**/out/",
      "**/next-env.d.ts",
      // A plain Node script that drives a browser; most of it runs inside the page.
      "tools/layout-check/",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ["*.js"],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    files: engineFiles,
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[raw=/^\\d*\\.\\d/]",
          message:
            "No decimal number literals in engine code. Figures come from the data as decimal strings (ADR 0003).",
        },
        {
          selector: "MemberExpression[object.name='Date'][property.name='now']",
          message: "Engine code is pure: the date is an input.",
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: "Engine code is pure: the date is an input.",
        },
        {
          selector: "MemberExpression[object.name='Math'][property.name='random']",
          message: "Engine code is deterministic: take a seeded generator as input.",
        },
      ],
      "no-restricted-globals": [
        "error",
        ...[
          "fetch",
          "XMLHttpRequest",
          "localStorage",
          "sessionStorage",
          "window",
          "document",
          "process",
        ].map((name) => ({ name, message: "Engine code has no I/O and no environment access." })),
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["node:*", "fs", "path", "os", "http", "https", "child_process"],
              message: "No I/O in engine code.",
            },
            {
              group: ["react", "react-*", "next", "next/*"],
              message: "No framework imports in engine code.",
            },
          ],
        },
      ],
    },
  },
);
