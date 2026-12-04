import { describe, expect, it } from "vitest";
import { anchor, edgeGeometry, focalPath, nodeMap, nodeSize } from "../../engine/geometry.js";
import type { DiagramNode } from "../../engine/types.js";

const box: DiagramNode = { id: "a", label: "A", x: 100, y: 100 };
const far: DiagramNode = { id: "b", label: "B", x: 600, y: 100 };

describe("nodeSize", () => {
  it("uses the default size of each kind", () => {
    expect(nodeSize(box)).toEqual({ w: 200, h: 80 });
    expect(nodeSize({ ...box, kind: "brain" })).toEqual({ w: 200, h: 120 });
    expect(nodeSize({ ...box, kind: "person" })).toEqual({ w: 90, h: 120 });
    expect(nodeSize({ ...box, kind: "focal", r: 50 })).toEqual({ w: 100, h: 100 });
  });
});

describe("anchor", () => {
  it("picks the side facing the target", () => {
    expect(anchor(box, undefined, { x: 600, y: 100 }).p).toEqual({ x: 200, y: 100 });
    expect(anchor(box, undefined, { x: 100, y: 500 }).p).toEqual({ x: 100, y: 140 });
  });

  it("honours an explicit side", () => {
    expect(anchor(box, "top", { x: 600, y: 100 })).toEqual({ p: { x: 100, y: 60 }, n: { x: 0, y: -1 } });
  });
});

describe("edgeGeometry", () => {
  it("draws a cubic path between the facing borders", () => {
    const g = edgeGeometry({ id: "e", from: "a", to: "b" }, nodeMap({ nodes: [box, far] }));
    expect(g.start).toEqual({ x: 200, y: 100 });
    expect(g.end).toEqual({ x: 500, y: 100 });
    expect(g.d).toMatch(/^M200\.0,100\.0 C/);
  });

  it("stops at a point for a boundary edge", () => {
    const g = edgeGeometry({ id: "e", from: "a", to: { x: 400, y: 300 } }, nodeMap({ nodes: [box] }));
    expect(g.end).toEqual({ x: 400, y: 300 });
  });

  it("returns an empty path for an unknown source", () => {
    expect(edgeGeometry({ id: "e", from: "x", to: "b" }, nodeMap({ nodes: [far] })).d).toBe("");
  });
});

describe("focalPath", () => {
  it("is a closed path that changes over time", () => {
    const n: DiagramNode = { id: "f", label: "F", x: 0, y: 0, kind: "focal" };
    expect(focalPath(n, 0)).toMatch(/^M.*Z$/);
    expect(focalPath(n, 1)).not.toBe(focalPath(n, 0));
  });
});
