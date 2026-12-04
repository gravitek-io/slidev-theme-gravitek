/**
 * Pure geometry of a flow diagram: node sizes, anchor points on node borders,
 * and the cubic Bezier path of each edge. No DOM: usable in Node and browsers.
 */
import type { DiagramData, DiagramEdge, DiagramNode, Point, Side } from "./types.js";

export const DEFAULT_WIDTH = 1600;
export const DEFAULT_HEIGHT = 800;
const FOCAL_RADIUS = 110;

export const canvasSize = (data: DiagramData) => ({
  w: data.width ?? DEFAULT_WIDTH,
  h: data.height ?? DEFAULT_HEIGHT,
});

/** Bounding size of a node, following the defaults of each kind */
export function nodeSize(n: DiagramNode): { w: number; h: number } {
  if (n.kind === "focal") {
    const r = focalRadius(n);
    return { w: r * 2, h: r * 2 };
  }
  if (n.kind === "person") return { w: n.w ?? 90, h: n.h ?? 120 };
  return { w: n.w ?? 200, h: n.h ?? (n.kind === "brain" ? 120 : 80) };
}

export const focalRadius = (n: DiagramNode): number => n.r ?? FOCAL_RADIUS;

const normalize = (v: Point): Point => {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
};

/**
 * Where an edge leaves (or reaches) a node, and the outward direction there.
 * Without an explicit side, the side facing `toward` is chosen. A focal node is
 * an ellipse slightly wider than tall, matching its drawn shape.
 */
export function anchor(n: DiagramNode, side: Side | undefined, toward: Point): { p: Point; n: Point } {
  const c = { x: n.x, y: n.y };
  if (n.kind === "focal") {
    const r = focalRadius(n);
    const d = normalize({ x: toward.x - c.x, y: toward.y - c.y });
    return { p: { x: c.x + d.x * r * 1.06, y: c.y + d.y * r * 0.94 }, n: d };
  }
  const { w, h } = nodeSize(n);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  const s: Side =
    side ?? (Math.abs(dx) * h > Math.abs(dy) * w ? (dx > 0 ? "right" : "left") : dy > 0 ? "bottom" : "top");
  if (s === "right") return { p: { x: c.x + w / 2, y: c.y }, n: { x: 1, y: 0 } };
  if (s === "left") return { p: { x: c.x - w / 2, y: c.y }, n: { x: -1, y: 0 } };
  if (s === "bottom") return { p: { x: c.x, y: c.y + h / 2 }, n: { x: 0, y: 1 } };
  return { p: { x: c.x, y: c.y - h / 2 }, n: { x: 0, y: -1 } };
}

export interface EdgeGeometry {
  /** SVG path data: one cubic Bezier from the source border to the target */
  d: string;
  start: Point;
  end: Point;
}

/**
 * Path of an edge. Control points leave each end along the border normal, at a
 * distance proportional to the edge length (30 to 220 units), times `bend`.
 */
export function edgeGeometry(e: DiagramEdge, nodes: Map<string, DiagramNode>): EdgeGeometry {
  const a = nodes.get(e.from);
  if (!a) return { d: "", start: { x: 0, y: 0 }, end: { x: 0, y: 0 } };
  const bNode = typeof e.to === "string" ? nodes.get(e.to) : undefined;
  const bPt: Point = typeof e.to === "string" ? { x: bNode?.x ?? 0, y: bNode?.y ?? 0 } : e.to;
  const s = anchor(a, e.fromSide, bPt);
  const t = bNode
    ? anchor(bNode, e.toSide, { x: a.x, y: a.y })
    : { p: bPt, n: normalize({ x: s.p.x - bPt.x, y: s.p.y - bPt.y }) };
  const dist = Math.hypot(t.p.x - s.p.x, t.p.y - s.p.y);
  const k = Math.min(220, Math.max(30, dist * 0.35)) * (e.bend ?? 1);
  const f = (v: number) => v.toFixed(1);
  const d =
    `M${f(s.p.x)},${f(s.p.y)} ` +
    `C${f(s.p.x + s.n.x * k)},${f(s.p.y + s.n.y * k)} ` +
    `${f(t.p.x + t.n.x * k)},${f(t.p.y + t.n.y * k)} ${f(t.p.x)},${f(t.p.y)}`;
  return { d, start: s.p, end: t.p };
}

export const nodeMap = (data: Pick<DiagramData, "nodes">): Map<string, DiagramNode> =>
  new Map(data.nodes.map((n) => [n.id, n]));

/**
 * Outline of the focal shape: a slightly irregular ellipse that "breathes"
 * with `time` (seconds) and swells with `pulse` (0 to 1).
 */
export function focalPath(n: DiagramNode, time = 0, pulse = 0): string {
  const r0 = focalRadius(n);
  const steps = 72;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r =
      r0 * 0.96 +
      5 * Math.sin(3 * a + time * 1.1) +
      4 * Math.sin(5 * a - time * 0.8) +
      3 * Math.sin(2 * a + time * 0.6) +
      pulse * 8;
    d += `${i ? "L" : "M"}${(n.x + Math.cos(a) * r * 1.08).toFixed(1)},${(n.y + Math.sin(a) * r * 0.92).toFixed(1)}`;
  }
  return `${d}Z`;
}
