import { describe, expect, it } from "vitest";
import { DiagramError, applyLayout, validateDiagram } from "../../engine/layout.js";
import type { DiagramLayout, DiagramSource } from "../../engine/types.js";
import { enterpriseBrain } from "../../diagrams/enterprise-brain.js";

const source: DiagramSource = {
  zones: [{ id: "z", label: "Zone" }],
  nodes: [
    { id: "a", label: "Alice" },
    { id: "b", label: "Brain", kind: "focal" },
  ],
  edges: [
    { id: "ab", from: "a", to: "b" },
    { id: "out", from: "a", to: { x: 0, y: 0 }, blocked: true },
  ],
  scenarios: [{ title: "One", flows: [{ edge: "ab", type: "pro" }], lit: ["a"] }],
};

const square: DiagramLayout = {
  width: 1080,
  height: 1080,
  zones: { z: { x: 20, y: 20, w: 400, h: 400 } },
  nodes: { a: { x: 200, y: 200, label: "A." }, b: { x: 700, y: 700, r: 90 } },
  edges: { ab: { bend: 0.5 }, out: { to: { x: 500, y: 100 } } },
};

describe("applyLayout", () => {
  it("merges positions, sizes, shorter labels and routing", () => {
    const d = applyLayout(source, square);
    expect(d.width).toBe(1080);
    expect(d.nodes[0]).toMatchObject({ id: "a", x: 200, y: 200, label: "A." });
    expect(d.nodes[1]).toMatchObject({ r: 90 });
    expect(d.zones?.[0]).toMatchObject({ x: 20, w: 400, label: "Zone" });
    expect(d.edges[0].bend).toBe(0.5);
    expect(d.edges[1].to).toEqual({ x: 500, y: 100 });
  });

  it("lists every unplaced element and unknown id at once", () => {
    const partial: DiagramLayout = { width: 10, height: 10, nodes: { a: { x: 1, y: 1 }, ghost: { x: 0, y: 0 } } };
    try {
      applyLayout(source, partial);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(DiagramError);
      expect((e as DiagramError).problems).toEqual([
        'layout places unknown node "ghost"',
        'node "b" has no position',
        'zone "z" has no position or size',
      ]);
    }
  });

  it("refuses an end point on an edge that ends on a node", () => {
    expect(() => applyLayout(source, { ...square, edges: { ab: { to: { x: 1, y: 1 } } } })).toThrow(/ends on a node/);
  });
});

describe("validateDiagram", () => {
  it("accepts the example diagram", () => {
    expect(validateDiagram(enterpriseBrain)).toEqual([]);
  });

  it("reports broken references", () => {
    const problems = validateDiagram({
      nodes: [
        { id: "a", label: "A", x: 0, y: 0 },
        { id: "a", label: "A again", x: 0, y: 0 },
      ],
      edges: [{ id: "e", from: "a", to: "nope" }],
      scenarios: [{ title: "S", flows: [{ edge: "x", type: "pro" }], lit: ["ghost"] }],
    });
    expect(problems).toEqual([
      'duplicate node id "a"',
      'edge "e" ends on unknown node "nope"',
      'scenario 1 ("S") uses unknown edge "x"',
      'scenario 1 ("S") lights unknown node "ghost"',
    ]);
  });
});
