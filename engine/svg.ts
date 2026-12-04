/**
 * SVG markup of a flow diagram, as a string. No DOM: runs in Node and browsers.
 *
 * - static mode: a standalone SVG file for one scenario. Styles are inlined,
 *   the canvas background is drawn, and since there are no particles, active
 *   flows are drawn as coloured edges with an arrow giving their direction.
 * - live mode: the markup the animated renderer (live.ts) mounts in a page.
 *   It carries data-* hooks for the animation and relies on the page stylesheet.
 */
import { canvasSize, edgeGeometry, focalPath, focalRadius, nodeMap, nodeSize } from "./geometry.js";
import { flowCss } from "./styles.js";
import { FLOW_TYPES, flowColor } from "./tokens.js";
import type { DiagramData, DiagramNode, FlowType } from "./types.js";

export type RenderMode = "static" | "live";

export interface RenderOptions {
  /** Scenario index, clamped to the existing scenarios (default 0) */
  scenario?: number;
  /** Default "static" */
  mode?: RenderMode;
  /** Prefix of the ids inside the SVG, to keep several diagrams in one page apart */
  idPrefix?: string;
}

/** What a scenario switches on: active flows by edge id, lit nodes, accent type */
export interface ScenarioState {
  index: number;
  flows: Map<string, { type: FlowType; reverse: boolean }>;
  lit: Set<string>;
  /** Flow type giving the scenario its colour: the first non-blocked flow */
  accent: FlowType;
}

const KNOWN_TYPES = new Set<string>(FLOW_TYPES);
const isFlowType = (t: unknown): t is FlowType => typeof t === "string" && KNOWN_TYPES.has(t);

export function scenarioState(data: DiagramData, index = 0): ScenarioState {
  const count = Math.max(1, data.scenarios.length);
  const i = Math.min(Math.max(0, Math.trunc(index)), count - 1);
  const s = data.scenarios[i];
  const flows = new Map<string, { type: FlowType; reverse: boolean }>();
  for (const f of s?.flows ?? []) if (isFlowType(f.type)) flows.set(f.edge, { type: f.type, reverse: !!f.reverse });
  return {
    index: i,
    flows,
    lit: new Set(s?.lit ?? []),
    accent: [...flows.values()].find((f) => f.type !== "blocked")?.type ?? "pro",
  };
}

/** "is-on", "is-dim" or "" for a node in a scenario */
export function nodeStateClass(n: DiagramNode, lit: Set<string>): string {
  if (n.kind === "focal") return "";
  if (lit.has(n.id)) return "is-on";
  return lit.size ? "is-dim" : "";
}

const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const cls = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

/** A finite number, or `fallback`: coordinates end up in markup, so never trust their type */
const num = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const optNum = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/**
 * Copy of the diagram that is safe to interpolate in markup: numbers are
 * numbers and chips are known flow types. Text is escaped where it is written.
 */
function normalize(data: DiagramData): DiagramData {
  return {
    ...data,
    width: optNum(data.width),
    height: optNum(data.height),
    zones: data.zones?.map((z) => ({ ...z, x: num(z.x), y: num(z.y), w: num(z.w), h: num(z.h) })),
    nodes: data.nodes.map((n) => ({
      ...n,
      x: num(n.x),
      y: num(n.y),
      w: optNum(n.w),
      h: optNum(n.h),
      r: optNum(n.r),
      chips: n.chips?.filter(isFlowType),
    })),
    edges: data.edges.map((e) => ({
      ...e,
      bend: optNum(e.bend),
      to: typeof e.to === "string" ? e.to : { x: num(e.to?.x), y: num(e.to?.y) },
    })),
  };
}

let counter = 0;
const nextPrefix = () => `gf${(++counter).toString(36)}`;

/** Colour of a flow type: a literal value in static mode, a theme variable in live mode */
type Paint = (t: FlowType) => string;
const literalPaint: Paint = flowColor;
const themePaint: Paint = (t) => `var(--g-flow-${t}, ${flowColor(t)})`;

function nodeMarkup(n: DiagramNode, state: string, paint: Paint): string {
  const { w, h } = nodeSize(n);
  const label = (x: number, y: number, extra = "") =>
    `<text class="${cls("g-flow__label", extra)}" x="${x}" y="${y}" text-anchor="middle">${esc(n.label)}</text>`;
  const sub = (x: number, y: number) =>
    n.sub ? `<text class="g-flow__sub" x="${x}" y="${y}" text-anchor="middle">${esc(n.sub)}</text>` : "";
  let body: string;
  if (n.kind === "person") {
    body =
      `<circle class="g-flow__shape" cx="${n.x}" cy="${n.y - 38}" r="17"/>` +
      `<path class="g-flow__shape" d="M${n.x - 34},${n.y + 18} Q${n.x - 30},${n.y - 16} ${n.x},${n.y - 16} Q${n.x + 30},${n.y - 16} ${n.x + 34},${n.y + 18} Z"/>` +
      label(n.x, n.y + 48) +
      sub(n.x, n.y + 68);
  } else {
    body = `<rect class="g-flow__box" x="${n.x - w / 2}" y="${n.y - h / 2}" width="${w}" height="${h}" rx="16"/>`;
    if (n.kind === "brain") {
      body += label(n.x, n.y - h / 2 + 34, "is-title") + `<circle cx="${n.x}" cy="${n.y + 18}" r="24" fill="url(#__P__-orb)"/>`;
    } else if (n.chips?.length) {
      body += `<text class="g-flow__sub" x="${n.x}" y="${n.y - 12}" text-anchor="middle">${esc(n.label)}</text>`;
      n.chips.forEach((chip, i) => {
        const cx = n.x + (i - (n.chips!.length - 1) / 2) * 42;
        body +=
          `<rect class="g-flow__chip" x="${cx - 15}" y="${n.y + 2}" width="30" height="30" rx="9"/>` +
          `<circle cx="${cx}" cy="${n.y + 17}" r="6" style="fill:${paint(chip)}" data-chip="${chip}"/>`;
      });
    } else {
      body += label(n.x, n.sub ? n.y - 4 : n.y + 6) + sub(n.x, n.y + 16);
    }
  }
  return `<g class="${cls("g-flow__node", state)}" data-node="${esc(n.id)}">${body}</g>`;
}

/** Renders the diagram for one scenario. See the module comment for the modes. */
export function renderSvg(input: DiagramData, options: RenderOptions = {}): string {
  const data = normalize(input);
  const mode = options.mode ?? "static";
  const isStatic = mode === "static";
  const P = options.idPrefix?.replace(/[^\w-]/g, "") || nextPrefix();
  const { w: W, h: H } = canvasSize(data);
  const state = scenarioState(data, options.scenario);
  const scenario = data.scenarios[state.index];
  const nodes = nodeMap(data);
  const focal = data.nodes.find((n) => n.kind === "focal");
  const paint = isStatic ? literalPaint : themePaint;

  const defs = [
    `<radialGradient id="${P}-focal" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#9fe3b4"/><stop offset=".5" stop-color="#45ba6b"/><stop offset="1" stop-color="#1f5a35"/></radialGradient>`,
    `<radialGradient id="${P}-orb" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#f8d98f"/><stop offset="1" stop-color="#8a5a06"/></radialGradient>`,
    `<filter id="${P}-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    `<filter id="${P}-halo" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="28"/></filter>`,
  ];
  if (isStatic) {
    defs.push(
      `<radialGradient id="${P}-bg" cx="50%" cy="48%" r="62%"><stop offset="0" stop-color="#2c3a42"/><stop offset="1" stop-color="#26333b"/></radialGradient>`,
      ...FLOW_TYPES.map(
        (t) =>
          `<marker id="${P}-arrow-${t}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 Z" fill="${flowColor(t)}"/></marker>`,
      ),
    );
  }

  const zones = (data.zones ?? [])
    .map(
      (z) =>
        `<g data-zone="${esc(z.id)}"><rect class="g-flow__zone" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="18"/>` +
        `<text class="g-flow__zone-label" x="${z.x + 18}" y="${z.y + 30}">${esc(z.label)}</text></g>`,
    )
    .join("");

  const edges = data.edges
    .map((e) => {
      const g = edgeGeometry(e, nodes);
      const flow = state.flows.get(e.id);
      const style = flow ? ` style="stroke:${paint(flow.type)}"` : "";
      const arrow =
        isStatic && flow && !e.blocked
          ? ` ${flow.reverse ? "marker-start" : "marker-end"}="url(#${P}-arrow-${flow.type})"`
          : "";
      let out = `<path class="${cls("g-flow__edge", e.blocked && "is-blocked", flow && "is-on")}" data-edge="${esc(e.id)}" d="${g.d}"${style}${arrow}/>`;
      if (e.blocked) {
        const { x, y } = g.end;
        out +=
          `<g class="${cls("g-flow__cross", flow && "is-on")}" data-cross="${esc(e.id)}"><circle cx="${x}" cy="${y}" r="11"/>` +
          `<path d="M${x - 4},${y - 4} L${x + 4},${y + 4} M${x + 4},${y - 4} L${x - 4},${y + 4}"/></g>`;
      }
      return out;
    })
    .join("");

  const nodeEls = data.nodes
    .filter((n) => n.kind !== "focal")
    .map((n) => nodeMarkup(n, nodeStateClass(n, state.lit), paint))
    .join("")
    .replaceAll("__P__", P);

  const focalEl = focal
    ? `<g data-focal="${esc(focal.id)}"><circle data-focal-halo="" cx="${focal.x}" cy="${focal.y}" r="${(focalRadius(focal) * 1.15).toFixed(1)}" fill="#45ba6b" opacity=".3" filter="url(#${P}-halo)"/>` +
      `<path data-focal-blob="" d="${focalPath(focal)}" fill="url(#${P}-focal)" stroke="#b8ecc8" stroke-opacity=".55" stroke-width="1.5"/>` +
      `<text class="g-flow__focal-label" x="${focal.x}" y="${focal.y + 9}" text-anchor="middle">${esc(focal.label)}</text></g>`
    : "";

  const title = scenario?.title ?? "";
  const head = isStatic
    ? `<title>${esc(title)}</title>${scenario?.text ? `<desc>${esc(scenario.text)}</desc>` : ""}<style>${flowCss(true, flowColor(state.accent))}</style>`
    : "";
  const background = isStatic ? `<rect width="${W}" height="${H}" rx="24" fill="url(#${P}-bg)"/>` : "";
  const particles = isStatic ? "" : `<g data-particles="" filter="url(#${P}-glow)"/>`;
  const size = isStatic ? ` width="${W}" height="${H}"` : "";

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="${cls("g-flow__svg", isStatic ? "g-flow--static" : "g-flow--live")}" viewBox="0 0 ${W} ${H}"${size} role="img" aria-label="${esc(title)}">` +
    head +
    `<defs>${defs.join("")}</defs>` +
    background +
    zones +
    `<g data-edges="">${edges}</g>` +
    nodeEls +
    focalEl +
    particles +
    `</svg>`
  );
}
