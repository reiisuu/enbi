import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores(["dist", ".artifacts", "enbi-promo"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    rules: {
      "no-console": "error",
      "no-debugger": "error",
    },
  },
  {
    files: ["src/lib/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name=/^(get|set)(FullYear|Month|Date|Day|Hours|Minutes|Seconds|Milliseconds)$/]",
          message: "Use the getUTC*/setUTC* methods. Simulated dates are UTC only.",
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length>1]",
          message: "Build dates with Date.UTC(...). The multi-argument Date constructor uses local time.",
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=1][arguments.0.type=/^(Literal|TemplateLiteral)$/]",
          message: "Use parseIso from calendar.ts. Date string parsing is time-zone dependent.",
        },
      ],
    },
  },
]);
