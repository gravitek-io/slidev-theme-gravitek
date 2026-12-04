import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIAGRAM_TOKENS } from "../../engine/tokens.js";

/** Declarations of the first `:root` block of styles/tokens.css */
function rootTokens(): Map<string, string> {
  const css = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
  const block = css.slice(css.indexOf(":root"), css.indexOf("}", css.indexOf(":root")));
  return new Map([...block.matchAll(/--g-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

describe("DIAGRAM_TOKENS", () => {
  it("matches styles/tokens.css, the source of truth", () => {
    const css = rootTokens();
    for (const [name, value] of Object.entries(DIAGRAM_TOKENS)) expect(css.get(name), name).toBe(value);
  });
});
