/**
 * Animated renderer: mounts a diagram in a page element and animates it.
 *
 * Particles travel along the active edges of the current scenario, coloured by
 * flow type; the focal shape breathes and pulses when a flow touches it.
 * Scenarios either autoplay or follow setStep() (Slidev clicks).
 *
 * Two clocks:
 * - "raf" (default): requestAnimationFrame, for pages and slides;
 * - "manual": time only moves through advance(), so a capture script can step
 *   exactly 1/30 s per video frame. With a seeded `random`, two captures of the
 *   same diagram give the same frames.
 */
import { canvasSize, focalPath } from "./geometry.js";
import { injectFlowStyles } from "./styles.js";
import { renderSvg, nodeStateClass, scenarioState, zoneStateClass, type ScenarioState } from "./svg.js";
import { FLOW_TYPES, flowColor } from "./tokens.js";
import type { DiagramData, DiagramNode, FlowType } from "./types.js";

export interface MountOptions {
  /** Scenario to show; leave undefined to autoplay */
  step?: number;
  /** Autoplay delay between scenarios, in ms (default 6000) */
  interval?: number;
  /** Show the scenario title and text under the diagram (default true) */
  caption?: boolean;
  /** Maximum diagram height in px; the width follows the canvas ratio */
  maxHeight?: number;
  /** Animation and autoplay pause while this returns false (e.g. a hidden slide) */
  isActive?: () => boolean;
  /** Freeze the animation; defaults to the prefers-reduced-motion setting */
  reducedMotion?: boolean;
  /** "raf" (default) or "manual" (time moves only through advance()) */
  clock?: "raf" | "manual";
  /** Source of randomness for particles; pass a seeded one for reproducible captures */
  random?: () => number;
  /** Called when the scenario changes, with its index */
  onScenarioChange?: (index: number) => void;
}

export interface FlowController {
  /** Index of the scenario on screen */
  readonly index: number;
  /** Shows a scenario; undefined resumes autoplay */
  setStep(step: number | undefined): void;
  /** Replaces the diagram (e.g. another layout), keeping the scenario index */
  setData(data: DiagramData): void;
  /** Moves time forward by `seconds` (manual clock) */
  advance(seconds: number): void;
  /** Stops the animation and empties the container */
  destroy(): void;
}

type Particle = {
  c: SVGCircleElement;
  p: SVGPathElement;
  len: number;
  t: number;
  v: number;
  j: number;
  rev: boolean;
  fadeOut: boolean;
};

const SPAWN_EVERY = 0.09; // seconds between two particles on an edge
const MAX_STEP = 1 / 30; // longest simulation step, in seconds

/** Small seeded PRNG (mulberry32), for reproducible captures */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let mounted = 0;

export function mountFlow(container: HTMLElement, initial: DiagramData, options: MountOptions = {}): FlowController {
  const doc = container.ownerDocument;
  const win = doc.defaultView;
  injectFlowStyles(doc);

  const random = options.random ?? Math.random;
  const manual = options.clock === "manual";
  const still = options.reducedMotion ?? !!win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const isActive = options.isActive ?? (() => true);
  const interval = (options.interval ?? 6000) / 1000;
  const prefix = `gfl${(++mounted).toString(36)}`;

  let data = initial;
  let step = options.step;
  let state: ScenarioState = scenarioState(data, step ?? 0);
  let elapsed = 0; // seconds since the last autoplay change
  let time = 0;
  let pulse = 0;
  let spawn = 0;
  let parts: Particle[] = [];
  let raf = 0;
  let last = 0;
  let colors: Record<FlowType, string> = Object.fromEntries(FLOW_TYPES.map((t) => [t, flowColor(t)])) as Record<FlowType, string>;

  const root = doc.createElement("div");
  root.className = still ? "g-flow g-flow--still" : "g-flow";
  container.replaceChildren(root);

  // Elements found after each render
  let svg: SVGSVGElement;
  let partsG: SVGGElement | null;
  let blob: SVGPathElement | null;
  let halo: SVGCircleElement | null;
  let caption: HTMLElement | null;
  let paths = new Map<string, SVGPathElement>();
  let focal: DiagramNode | undefined;
  let focalEdges = new Set<string>();

  function render() {
    const { w, h } = canvasSize(data);
    const html = renderSvg(data, { mode: "live", scenario: state.index, idPrefix: prefix });
    root.innerHTML =
      html + (options.caption === false ? "" : `<div class="g-flow__caption" aria-live="polite"></div>`);
    svg = root.querySelector("svg")!;
    if (options.maxHeight) svg.style.width = `min(100%, ${Math.round((options.maxHeight * w) / h)}px)`;
    partsG = svg.querySelector("[data-particles]");
    blob = svg.querySelector("[data-focal-blob]");
    halo = svg.querySelector("[data-focal-halo]");
    caption = root.querySelector(".g-flow__caption");
    paths = new Map([...svg.querySelectorAll<SVGPathElement>("path[data-edge]")].map((p) => [p.dataset.edge!, p]));
    focal = data.nodes.find((n) => n.kind === "focal");
    focalEdges = new Set(
      data.edges.filter((e) => focal && (e.from === focal.id || e.to === focal.id)).map((e) => e.id),
    );
    parts = [];
    readColors();
    paintScenario();
  }

  function readColors() {
    const cs = win?.getComputedStyle(root);
    for (const t of FLOW_TYPES) colors[t] = cs?.getPropertyValue(`--g-flow-${t}`).trim() || flowColor(t);
  }

  /** Applies the current scenario to the mounted markup (CSS transitions do the rest) */
  function paintScenario() {
    const scenario = data.scenarios[state.index];
    root.style.setProperty("--g-accent", `var(--g-flow-${state.accent}, ${flowColor(state.accent)})`);
    svg.setAttribute("aria-label", scenario?.title ?? "");
    for (const [id, p] of paths) {
      const flow = state.flows.get(id);
      p.classList.toggle("is-on", !!flow);
      p.style.stroke = flow ? `var(--g-flow-${flow.type}, ${flowColor(flow.type)})` : "";
    }
    for (const cross of svg.querySelectorAll<SVGGElement>("[data-cross]"))
      cross.classList.toggle("is-on", state.flows.has(cross.dataset.cross!));
    for (const pill of svg.querySelectorAll<SVGGElement>("[data-edge-label]")) {
      const flow = state.flows.get(pill.dataset.edgeLabel!);
      pill.classList.toggle("is-on", !!flow);
      const rect = pill.querySelector("rect");
      if (rect) rect.style.stroke = flow ? `var(--g-flow-${flow.type}, ${flowColor(flow.type)})` : "";
    }
    for (const z of data.zones ?? []) {
      const g = svg.querySelector<SVGGElement>(`[data-zone="${CSS.escape(z.id)}"]`);
      if (!g) continue;
      const cls = zoneStateClass(z, state.zones);
      g.classList.toggle("is-on", cls === "is-on");
      g.classList.toggle("is-dim", cls === "is-dim");
    }
    for (const n of data.nodes) {
      const g = svg.querySelector<SVGGElement>(`[data-node="${CSS.escape(n.id)}"]`);
      if (!g) continue;
      const cls = nodeStateClass(n, state.lit);
      g.classList.toggle("is-on", cls === "is-on");
      g.classList.toggle("is-dim", cls === "is-dim");
    }
    if (caption) {
      caption.replaceChildren();
      if (scenario) {
        const dot = doc.createElement("span");
        dot.className = "g-flow__dot";
        const title = doc.createElement("strong");
        title.textContent = scenario.title;
        caption.append(dot, title);
        if (scenario.text) {
          const text = doc.createElement("span");
          text.className = "g-flow__text";
          text.textContent = scenario.text;
          caption.append(text);
        }
      }
    }
  }

  function show(index: number) {
    const next = scenarioState(data, index);
    if (next.index === state.index && step !== undefined) return;
    state = next;
    pulse = 1;
    paintScenario();
    options.onScenarioChange?.(state.index);
  }

  function drawFocal() {
    if (!focal || !blob) return;
    blob.setAttribute("d", focalPath(focal, time, pulse));
    halo?.setAttribute("opacity", (0.3 + pulse * 0.25).toFixed(2));
  }

  /** One simulation step of `dt` seconds */
  function tick(dt: number) {
    time += dt;
    pulse = Math.max(0, pulse - dt * 1.2);

    if (step === undefined && data.scenarios.length > 1) {
      elapsed += dt;
      if (elapsed >= interval) {
        elapsed = 0;
        show((state.index + 1) % data.scenarios.length);
      }
    }

    spawn += dt;
    if (spawn > SPAWN_EVERY && partsG) {
      spawn = 0;
      for (const [id, f] of state.flows) {
        const p = paths.get(id);
        if (!p) continue;
        const c = doc.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("r", (1.4 + random() * 1.8).toFixed(1));
        c.setAttribute("fill", colors[f.type]);
        partsG.appendChild(c);
        parts.push({
          c,
          p,
          len: p.getTotalLength(),
          t: 0,
          v: 0.45 + random() * 0.25,
          j: (random() - 0.5) * 5,
          rev: f.reverse,
          fadeOut: f.type === "blocked",
        });
      }
    }

    parts = parts.filter((o) => {
      o.t += dt * o.v;
      if (o.t >= 1) {
        o.c.remove();
        return false;
      }
      const pt = o.p.getPointAtLength(o.len * (o.rev ? 1 - o.t : o.t));
      o.c.setAttribute("cx", (pt.x + o.j * Math.sin(o.t * 6)).toFixed(1));
      o.c.setAttribute("cy", pt.y.toFixed(1));
      const a = o.fadeOut ? 1 - o.t : Math.min(1, o.t * 5, (1 - o.t) * 5);
      o.c.setAttribute("opacity", a.toFixed(2));
      return true;
    });

    if (focal && random() < dt * 2 && [...state.flows.keys()].some((id) => focalEdges.has(id)))
      pulse = Math.min(1, pulse + 0.35);
    drawFocal();
  }

  function frame(now: number) {
    raf = win!.requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!isActive() || doc.hidden) return;
    tick(dt);
  }

  render();
  drawFocal();
  if (!still && !manual && win) raf = win.requestAnimationFrame(frame);

  return {
    get index() {
      return state.index;
    },
    setStep(next) {
      step = next;
      elapsed = 0;
      if (next !== undefined) show(next);
    },
    setData(next) {
      data = next;
      state = scenarioState(data, state.index);
      render();
      drawFocal();
    },
    advance(seconds) {
      if (still) return;
      let left = seconds;
      while (left > 1e-9) {
        const dt = Math.min(MAX_STEP, left);
        tick(dt);
        left -= dt;
      }
    },
    destroy() {
      if (raf) win?.cancelAnimationFrame(raf);
      parts = [];
      container.replaceChildren();
    },
  };
}
