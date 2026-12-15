/**
 * Tests of the component library beyond the original box, person, brain and
 * focal: agent, store, gate and stack nodes, step badges, focal tones, group
 * zones, zones lit by a scenario and edge labels.
 */
import { describe, expect, it } from "vitest";
import { edgeGeometry, nodeMap, nodeSize } from "../../engine/geometry.js";
import { validateDiagram } from "../../engine/layout.js";
import { renderSvg, scenarioState } from "../../engine/svg.js";
import type { DiagramData, DiagramNode } from "../../engine/types.js";

const at = (n: Omit<DiagramNode, "x" | "y">, x = 300, y = 300): DiagramNode => ({ ...n, x, y });

const diagram: DiagramData = {
  zones: [
    { id: "lane", label: "Direct provisioning", x: 20, y: 20, w: 900, h: 300, kind: "group" },
    { id: "other", label: "Generated IaC", x: 20, y: 400, w: 900, h: 300 },
  ],
  nodes: [
    at({ id: "ag", label: "AI agent", kind: "agent", step: 1 }, 200, 150),
    at({ id: "api", label: "Intent API", sub: "policies", kind: "gate", step: 2 }, 600, 150),
    at({ id: "db", label: "State", kind: "store" }, 600, 550),
    at({ id: "k8s", label: "Clusters", kind: "stack" }, 1100, 150),
    at({ id: "core", label: "Platform", kind: "focal", tone: "agent" }, 1100, 550),
  ],
  edges: [
    { id: "e1", from: "ag", to: "api", label: "MCP" },
    { id: "e2", from: "api", to: "k8s" },
    { id: "e3", from: "api", to: "db" },
  ],
  scenarios: [
    { title: "Direct", flows: [{ edge: "e1", type: "agent" }], lit: ["ag", "api"], zones: ["lane"] },
    { title: "Nothing lit", flows: [] },
  ],
};

describe("node sizes of the new kinds", () => {
  it("gives each kind a default size that fits a short label", () => {
    expect(nodeSize(at({ id: "a", label: "A", kind: "agent" }))).toEqual({ w: 200, h: 80 });
    expect(nodeSize(at({ id: "a", label: "A", kind: "store" }))).toEqual({ w: 160, h: 100 });
    expect(nodeSize(at({ id: "a", label: "A", kind: "gate" }))).toEqual({ w: 200, h: 80 });
    expect(nodeSize(at({ id: "a", label: "A", kind: "stack" }))).toEqual({ w: 200, h: 96 });
  });
});

describe("edgeGeometry midpoint", () => {
  it("returns the middle of the curve, where an edge label sits", () => {
    const g = edgeGeometry(diagram.edges[0]!, nodeMap(diagram));
    // A straight horizontal edge between two nodes on the same row
    expect(g.mid.y).toBeCloseTo(150);
    expect(g.mid.x).toBeCloseTo((g.start.x + g.end.x) / 2);
  });
});

describe("renderSvg of the new components", () => {
  const svg = renderSvg(diagram, { scenario: 0, idPrefix: "t" });

  it("draws an agent with its spark in the agent colour", () => {
    expect(svg).toMatch(/data-node="ag"[^]*?class="g-flow__glyph"[^>]*fill:#b98bff/);
  });

  it("draws a store as a cylinder with a rim, a gate as a hexagon, a stack as three cards", () => {
    expect(svg).toMatch(/data-node="db"[^]*?class="g-flow__rim"/);
    expect(svg).toMatch(/data-node="api"><path class="g-flow__box"/);
    const stack = svg.slice(svg.indexOf('data-node="k8s"'));
    expect(stack.match(/class="g-flow__box is-back"/g)).toHaveLength(2);
  });

  it("numbers steps with a badge", () => {
    expect(svg).toMatch(/data-node="api"[^]*?class="g-flow__step"[^]*?>2<\/text>/);
  });

  it("fills a toned focal with the gradient of its flow colour", () => {
    expect(svg).toContain('<stop offset=".5" stop-color="#b98bff"/>');
    expect(svg).toMatch(/data-focal-halo=""[^>]*fill="#b98bff"/);
  });

  it("draws a group zone as a solid area and lights the zones of the scenario", () => {
    expect(svg).toContain('class="g-flow__zone is-group"');
    expect(svg).toContain('class="g-flow__zone-g is-on" data-zone="lane"');
    expect(svg).toContain('class="g-flow__zone-g is-dim" data-zone="other"');
    const idle = renderSvg(diagram, { scenario: 1, idPrefix: "t" });
    expect(idle).toContain('class="g-flow__zone-g" data-zone="other"');
  });

  it("labels an edge, coloured when its flow is active", () => {
    expect(svg).toMatch(/class="g-flow__edge-label is-on" data-edge-label="e1"[^]*?stroke:#b98bff[^]*?>MCP<\/text>/);
    expect(svg).not.toContain('data-edge-label="e2"');
  });

  it("knows the lit zones of a scenario", () => {
    expect([...scenarioState(diagram, 0).zones]).toEqual(["lane"]);
  });

  it("escapes labels and ignores a step or tone that is not valid", () => {
    const evil = renderSvg(
      {
        nodes: [
          at({ id: "a", label: "A", step: '1"><x' as unknown as number }),
          at({ id: "f", label: "F", kind: "focal", tone: "red;x" as never }, 900, 300),
        ],
        edges: [{ id: "e", from: "a", to: "f", label: "<b>" }],
        scenarios: [{ title: "T", flows: [] }],
      },
      { idPrefix: "t" },
    );
    expect(evil).not.toMatch(/<x|<b>/);
    expect(evil).not.toContain('class="g-flow__step"');
    expect(evil).toContain('<stop offset=".5" stop-color="#45ba6b"/>');
  });
});

describe("validateDiagram of the new fields", () => {
  it("reports unknown lit zones and focal tones", () => {
    const bad: DiagramData = {
      ...diagram,
      nodes: diagram.nodes.map((n) => (n.kind === "focal" ? { ...n, tone: "blocked" as never } : n)),
      scenarios: [{ title: "S", flows: [], zones: ["nowhere"] }],
    };
    expect(validateDiagram(bad)).toEqual([
      'node "core" has an unknown tone "blocked"',
      'scenario 1 ("S") lights unknown zone "nowhere"',
    ]);
    expect(validateDiagram(diagram)).toEqual([]);
  });
});
