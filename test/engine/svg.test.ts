import { describe, expect, it } from "vitest";
import { renderSvg, scenarioState } from "../../engine/svg.js";
import type { DiagramData } from "../../engine/types.js";
import { enterpriseBrain } from "../../diagrams/enterprise-brain.js";

describe("scenarioState", () => {
  it("clamps the index and finds the accent flow", () => {
    const last = enterpriseBrain.scenarios.length - 1;
    expect(scenarioState(enterpriseBrain, 99).index).toBe(last);
    expect(scenarioState(enterpriseBrain, -3).index).toBe(0);
    // The last scenario mixes attention and blocked flows: the accent is attention
    expect(scenarioState(enterpriseBrain, last).accent).toBe("attention");
  });
});

/** Attributes without a value: valid HTML, but not XML, so a standalone SVG file would not open */
function valuelessAttributes(svg: string): string[] {
  const out: string[] = [];
  for (const [tag] of svg.matchAll(/<[a-zA-Z][^>]*>/g)) {
    const rest = tag.replace(/"[^"]*"/g, "").replace(/^<[\w:-]+/, "").replace(/\/?>$/, "");
    for (const token of rest.trim().split(/\s+/).filter(Boolean)) if (!token.endsWith("=")) out.push(`${token} in ${tag.slice(0, 40)}`);
  }
  return out;
}

describe("renderSvg static", () => {
  const svg = renderSvg(enterpriseBrain, { scenario: 0, idPrefix: "t" });

  it("is well-formed XML: every attribute has a value", () => {
    expect(valuelessAttributes(svg)).toEqual([]);
    expect(valuelessAttributes(renderSvg(enterpriseBrain, { mode: "live", idPrefix: "t" }))).toEqual([]);
  });

  it("is a standalone SVG with inlined styles and size", () => {
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toContain('width="1600" height="800"');
    expect(svg).toContain("<style>");
    expect(svg).not.toContain("var(--g-");
    expect(svg).toContain("<title>Alice crosses with her pro identity</title>");
  });

  it("draws active flows as coloured arrows instead of particles", () => {
    expect(svg).not.toContain("data-particles");
    expect(svg).toMatch(/data-edge="crossL"[^>]*stroke:#45ba6b[^>]*marker-end="url\(#t-arrow-pro\)"/);
  });

  it("points the arrow backwards for a reverse flow", () => {
    const s2 = renderSvg(enterpriseBrain, { scenario: 1, idPrefix: "t" });
    expect(s2).toMatch(/data-edge="ag2brainL"[^>]*marker-start="url\(#t-arrow-agent\)"/);
  });

  it("lights and dims nodes", () => {
    expect(svg).toContain('class="g-flow__node is-on" data-node="empL"');
    expect(svg).toContain('class="g-flow__node is-dim" data-node="empR"');
  });

  it("shows a blocked flow with its cross and no arrow", () => {
    const s4 = renderSvg(enterpriseBrain, { scenario: 3, idPrefix: "t" });
    expect(s4).toContain('class="g-flow__cross is-on" data-cross="blockL"');
    expect(s4).not.toContain("arrow-blocked)");
  });
});

describe("renderSvg live", () => {
  it("keeps theme variables and leaves room for particles", () => {
    const svg = renderSvg(enterpriseBrain, { mode: "live", idPrefix: "t" });
    expect(svg).toContain("data-particles");
    expect(svg).toContain("var(--g-flow-pro, #45ba6b)");
    expect(svg).not.toContain("<style>");
  });
});

describe("renderSvg safety", () => {
  it("escapes text and ignores values that are not numbers or flow types", () => {
    const evil = {
      nodes: [
        { id: 'a"><script>', label: "<b>x</b>", x: '1"><script>' as unknown as number, y: 0, chips: ["pro", "x)<i>" as never] },
      ],
      edges: [],
      scenarios: [{ title: "</title><script>", flows: [{ edge: "e", type: "pro;fill:red" as never }] }],
    } satisfies DiagramData;
    const svg = renderSvg(evil, { idPrefix: '"><x' });
    expect(svg).not.toMatch(/<script|<b>|<i>|<x/);
    expect(svg).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(svg).toContain('x="-100"');
  });
});
