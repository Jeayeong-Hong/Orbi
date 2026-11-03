import { defineConfig } from "steiger";
import fsd from "@feature-sliced/steiger-plugin";

export default defineConfig([
  ...fsd.configs.recommended,
  {
    rules: {
      "fsd/no-wildcard-exports": "error",
      // Plugin 0.8.2 recognizes _app/_pages in its dependency rules, but its
      // spelling heuristic rejects these official Next.js names. Disable only
      // that heuristic; dependency and public API checks remain enabled.
      "fsd/typo-in-layer-name": "off"
    }
  }
]);
