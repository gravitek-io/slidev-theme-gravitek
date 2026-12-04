/**
 * Exports one static SVG per scenario of the example diagram, with the engine
 * alone (no Slidev, no browser), to dist/static/enterprise-brain/.
 * Run with `pnpm export:static` (it builds the engine first).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { renderSvg, validateDiagram } from "../lib/engine/index.js";
import { enterpriseBrain } from "../lib/diagrams/enterprise-brain.js";

const problems = validateDiagram(enterpriseBrain);
if (problems.length) {
  console.error(`Invalid diagram:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

const out = new URL("../dist/static/enterprise-brain/", import.meta.url);
mkdirSync(out, { recursive: true });
enterpriseBrain.scenarios.forEach((s, i) => {
  const file = new URL(`scenario-${i + 1}.svg`, out);
  writeFileSync(file, renderSvg(enterpriseBrain, { scenario: i, idPrefix: `eb${i + 1}` }));
  console.log(`${file.pathname}  ${s.title}`);
});
