import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import { fileURLToPath } from "node:url";

export default defineConfig([
  globalIgnores(["**/.next/**", "**/node_modules/**", "**/next-env.d.ts", "**/playwright-report/**", "**/test-results/**", ".local/**"]),
  ...nextVitals,
  ...nextTypescript,
  {
    settings: {
      next: { rootDir: fileURLToPath(new URL("./apps/web/", import.meta.url)) },
      "import/resolver": { typescript: { project: ["apps/web/tsconfig.json", "packages/ui/tsconfig.json"] } }
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "import/no-cycle": "error",
      "import/no-self-import": "error"
    }
  },
  {
    files: ["packages/ui/**/*.{ts,tsx}"],
    rules: {
      "@next/next/no-html-link-for-pages": "off",
      "no-restricted-imports": ["error", { patterns: [{ group: ["next", "next/**", "@orbi/web", "@orbi/web/**", "**/apps/**"], message: "Shared UI cannot depend on apps or Next.js." }] }]
    }
  }
]);
