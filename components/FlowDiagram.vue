<script setup lang="ts">
/**
 * FlowDiagram - Animated architecture diagram in the Gravitek style.
 *
 * Zones (dashed trust boundaries), nodes and edges are placed manually in a
 * 1600 x 800 canvas by default. Each scenario lights some nodes and sends
 * particles along some edges, coloured by flow type (pro, agent, ingest,
 * attention, blocked). See types/flow-diagram.ts for the data model.
 *
 * Props:
 * - data: DiagramData - zones, nodes, edges and scenarios
 * - step: number - Scenario index, usually `$clicks`; omit it to autoplay
 * - interval: number - Autoplay delay in ms (default 6000)
 * - caption: boolean - Show the scenario title and text under the diagram (default true)
 * - maxHeight: number - Maximum diagram height in slide pixels (default 360), so the
 *   diagram, a slide title and the caption fit on one slide
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useIsSlideActive } from "@slidev/client";
import type {
  DiagramData,
  DiagramEdge,
  DiagramNode,
  FlowType,
  Side,
} from "../types/flow-diagram";

const props = withDefaults(
  defineProps<{
    data: DiagramData;
    step?: number;
    interval?: number;
    caption?: boolean;
    maxHeight?: number;
  }>(),
  { interval: 6000, caption: true, maxHeight: 360 },
);

const uid = `fd${Math.random().toString(36).slice(2, 8)}`;
const W = computed(() => props.data.width ?? 1600);
const H = computed(() => props.data.height ?? 800);
const svgWidth = computed(() => `min(100%, ${Math.round((props.maxHeight * W.value) / H.value)}px)`);

// ---------- Geometry ----------
type Pt = { x: number; y: number };
const nodeById = computed(() => {
  const m = new Map<string, DiagramNode>();
  for (const n of props.data.nodes) m.set(n.id, n);
  return m;
});

function size(n: DiagramNode) {
  if (n.kind === "focal") {
    const r = n.r ?? 110;
    return { w: r * 2, h: r * 2 };
  }
  if (n.kind === "person") return { w: n.w ?? 90, h: n.h ?? 120 };
  return { w: n.w ?? 200, h: n.h ?? (n.kind === "brain" ? 120 : 80) };
}

const norm = (v: Pt): Pt => {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
};

function anchor(n: DiagramNode, side: Side | undefined, toward: Pt) {
  const c = { x: n.x, y: n.y };
  if (n.kind === "focal") {
    const r = n.r ?? 110;
    const d = norm({ x: toward.x - c.x, y: toward.y - c.y });
    return { p: { x: c.x + d.x * r * 1.06, y: c.y + d.y * r * 0.94 }, n: d };
  }
  const { w, h } = size(n);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  const s: Side =
    side ??
    (Math.abs(dx) * h > Math.abs(dy) * w
      ? dx > 0 ? "right" : "left"
      : dy > 0 ? "bottom" : "top");
  if (s === "right") return { p: { x: c.x + w / 2, y: c.y }, n: { x: 1, y: 0 } };
  if (s === "left") return { p: { x: c.x - w / 2, y: c.y }, n: { x: -1, y: 0 } };
  if (s === "bottom") return { p: { x: c.x, y: c.y + h / 2 }, n: { x: 0, y: 1 } };
  return { p: { x: c.x, y: c.y - h / 2 }, n: { x: 0, y: -1 } };
}

function edgePath(e: DiagramEdge) {
  const a = nodeById.value.get(e.from);
  if (!a) return { d: "", end: { x: 0, y: 0 } };
  const bNode = typeof e.to === "string" ? nodeById.value.get(e.to) : undefined;
  const bPt: Pt = typeof e.to === "string" ? { x: bNode?.x ?? 0, y: bNode?.y ?? 0 } : e.to;
  const s = anchor(a, e.fromSide, bPt);
  const t = bNode
    ? anchor(bNode, e.toSide, { x: a.x, y: a.y })
    : { p: bPt, n: norm({ x: s.p.x - bPt.x, y: s.p.y - bPt.y }) };
  const dist = Math.hypot(t.p.x - s.p.x, t.p.y - s.p.y);
  const k = Math.min(220, Math.max(30, dist * 0.35)) * (e.bend ?? 1);
  const f = (v: number) => v.toFixed(1);
  const d = `M${f(s.p.x)},${f(s.p.y)} C${f(s.p.x + s.n.x * k)},${f(s.p.y + s.n.y * k)} ${f(t.p.x + t.n.x * k)},${f(t.p.y + t.n.y * k)} ${f(t.p.x)},${f(t.p.y)}`;
  return { d, end: t.p };
}

const edges = computed(() =>
  props.data.edges.map((e) => ({ ...e, ...edgePath(e) })),
);

// ---------- Scenarios ----------
const auto = ref(0);
const count = computed(() => Math.max(1, props.data.scenarios.length));
const index = computed(() => {
  const raw = props.step ?? auto.value;
  return Math.min(Math.max(0, raw), count.value - 1);
});
const scenario = computed(() => props.data.scenarios[index.value]);
const activeFlows = computed(() => {
  const m = new Map<string, { type: FlowType; reverse: boolean }>();
  for (const f of scenario.value?.flows ?? [])
    m.set(f.edge, { type: f.type, reverse: !!f.reverse });
  return m;
});
const lit = computed(() => new Set(scenario.value?.lit ?? []));
const accentType = computed<FlowType>(
  () => scenario.value?.flows.find((f) => f.type !== "blocked")?.type ?? "pro",
);
const flowVar = (t: FlowType) => `var(--g-flow-${t})`;

function nodeState(n: DiagramNode) {
  if (n.kind === "focal") return "";
  if (lit.value.has(n.id)) return "is-on";
  return lit.value.size ? "is-dim" : "";
}

// ---------- Animation ----------
const root = ref<HTMLElement>();
const partsG = ref<SVGGElement>();
const blob = ref<SVGPathElement>();
const halo = ref<SVGCircleElement>();
const pathEls: Record<string, SVGPathElement> = {};
const isActive = useIsSlideActive();
const focal = computed(() => props.data.nodes.find((n) => n.kind === "focal"));

let raf = 0;
let timer: ReturnType<typeof setInterval> | undefined;
let last = 0;
let spawn = 0;
let time = 0;
let pulse = 0;
let colors: Record<string, string> = {};
type Particle = { c: SVGCircleElement; p: SVGPathElement; len: number; t: number; v: number; j: number; rev: boolean; fadeOut: boolean };
let parts: Particle[] = [];

function readColors() {
  if (!root.value) return;
  const cs = getComputedStyle(root.value);
  for (const t of ["pro", "agent", "ingest", "attention", "blocked"])
    colors[t] = cs.getPropertyValue(`--g-flow-${t}`).trim() || "#45ba6b";
}

function drawBlob() {
  const n = focal.value;
  if (!n || !blob.value) return;
  const r0 = n.r ?? 110;
  let d = "";
  const steps = 72;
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
  blob.value.setAttribute("d", `${d}Z`);
  halo.value?.setAttribute("opacity", (0.3 + pulse * 0.25).toFixed(2));
}

function clearParticles() {
  for (const o of parts) o.c.remove();
  parts = [];
}

function frame(now: number) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  if (!isActive.value || document.hidden) return;
  time += dt;
  pulse = Math.max(0, pulse - dt * 1.2);
  spawn += dt;
  if (spawn > 0.09 && partsG.value) {
    spawn = 0;
    for (const [id, f] of activeFlows.value) {
      const p = pathEls[id];
      if (!p) continue;
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("r", (1.4 + Math.random() * 1.8).toFixed(1));
      c.setAttribute("fill", colors[f.type]);
      partsG.value.appendChild(c);
      parts.push({ c, p, len: p.getTotalLength(), t: 0, v: 0.45 + Math.random() * 0.25, j: (Math.random() - 0.5) * 5, rev: f.reverse, fadeOut: f.type === "blocked" });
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
  if (focal.value && Math.random() < dt * 2) {
    const touches = [...activeFlows.value.keys()].some((id) => {
      const e = props.data.edges.find((x) => x.id === id);
      return e && (e.from === focal.value!.id || e.to === focal.value!.id);
    });
    if (touches) pulse = Math.min(1, pulse + 0.35);
  }
  drawBlob();
}

watch(index, () => {
  pulse = 1;
});

onMounted(() => {
  readColors();
  drawBlob();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still) raf = requestAnimationFrame(frame);
  if (props.step === undefined && !still)
    timer = setInterval(() => {
      if (isActive.value) auto.value = (auto.value + 1) % count.value;
    }, props.interval);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  if (timer) clearInterval(timer);
  clearParticles();
});
</script>

<template>
  <div ref="root" class="g-flow" :style="{ '--g-accent': flowVar(accentType) }">
    <svg class="g-flow__svg" :style="{ width: svgWidth }" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="scenario?.title">
      <defs>
        <radialGradient :id="`${uid}-focal`" cx="42%" cy="38%" r="70%">
          <stop offset="0" stop-color="#9fe3b4" />
          <stop offset=".5" stop-color="#45ba6b" />
          <stop offset="1" stop-color="#1f5a35" />
        </radialGradient>
        <radialGradient :id="`${uid}-orb`" cx="40%" cy="35%" r="70%">
          <stop offset="0" stop-color="#f8d98f" />
          <stop offset="1" stop-color="#8a5a06" />
        </radialGradient>
        <filter :id="`${uid}-glow`" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter :id="`${uid}-halo`" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
      </defs>

      <!-- Zones -->
      <g v-for="z in data.zones ?? []" :key="z.id">
        <rect class="g-flow__zone" :x="z.x" :y="z.y" :width="z.w" :height="z.h" rx="18" />
        <text class="g-flow__zone-label" :x="z.x + 18" :y="z.y + 30">{{ z.label }}</text>
      </g>

      <!-- Edges -->
      <g>
        <template v-for="e in edges" :key="e.id">
          <path
            :ref="(el) => { if (el) pathEls[e.id] = el as SVGPathElement }"
            :d="e.d"
            class="g-flow__edge"
            :class="{ 'is-blocked': e.blocked, 'is-on': activeFlows.has(e.id) }"
            :style="activeFlows.has(e.id) ? { stroke: flowVar(activeFlows.get(e.id)!.type) } : undefined"
          />
          <g v-if="e.blocked" class="g-flow__cross" :class="{ 'is-on': activeFlows.has(e.id) }">
            <circle :cx="e.end.x" :cy="e.end.y" r="11" />
            <path :d="`M${e.end.x - 4},${e.end.y - 4} L${e.end.x + 4},${e.end.y + 4} M${e.end.x + 4},${e.end.y - 4} L${e.end.x - 4},${e.end.y + 4}`" />
          </g>
        </template>
      </g>

      <!-- Nodes -->
      <g v-for="n in data.nodes.filter((x) => x.kind !== 'focal')" :key="n.id" class="g-flow__node" :class="nodeState(n)">
        <template v-if="n.kind === 'person'">
          <circle class="g-flow__shape" :cx="n.x" :cy="n.y - 38" r="17" />
          <path class="g-flow__shape" :d="`M${n.x - 34},${n.y + 18} Q${n.x - 30},${n.y - 16} ${n.x},${n.y - 16} Q${n.x + 30},${n.y - 16} ${n.x + 34},${n.y + 18} Z`" />
          <text class="g-flow__label" :x="n.x" :y="n.y + 48" text-anchor="middle">{{ n.label }}</text>
          <text v-if="n.sub" class="g-flow__sub" :x="n.x" :y="n.y + 68" text-anchor="middle">{{ n.sub }}</text>
        </template>
        <template v-else>
          <rect class="g-flow__box" :x="n.x - size(n).w / 2" :y="n.y - size(n).h / 2" :width="size(n).w" :height="size(n).h" rx="16" />
          <template v-if="n.kind === 'brain'">
            <text class="g-flow__label is-title" :x="n.x" :y="n.y - size(n).h / 2 + 34" text-anchor="middle">{{ n.label }}</text>
            <circle :cx="n.x" :cy="n.y + 18" r="24" :fill="`url(#${uid}-orb)`" />
          </template>
          <template v-else-if="n.chips?.length">
            <text class="g-flow__sub" :x="n.x" :y="n.y - 12" text-anchor="middle">{{ n.label }}</text>
            <g v-for="(chip, i) in n.chips" :key="i">
              <rect class="g-flow__chip" :x="n.x + (i - (n.chips.length - 1) / 2) * 42 - 15" :y="n.y + 2" width="30" height="30" rx="9" />
              <circle :cx="n.x + (i - (n.chips.length - 1) / 2) * 42" :cy="n.y + 17" r="6" :fill="flowVar(chip)" />
            </g>
          </template>
          <template v-else>
            <text class="g-flow__label" :x="n.x" :y="n.sub ? n.y - 4 : n.y + 6" text-anchor="middle">{{ n.label }}</text>
            <text v-if="n.sub" class="g-flow__sub" :x="n.x" :y="n.y + 16" text-anchor="middle">{{ n.sub }}</text>
          </template>
        </template>
      </g>

      <!-- Focal element -->
      <g v-if="focal">
        <circle ref="halo" :cx="focal.x" :cy="focal.y" :r="(focal.r ?? 110) * 1.15" fill="#45ba6b" opacity=".3" :filter="`url(#${uid}-halo)`" />
        <path ref="blob" :fill="`url(#${uid}-focal)`" stroke="#b8ecc8" stroke-opacity=".55" stroke-width="1.5" />
        <text class="g-flow__focal-label" :x="focal.x" :y="focal.y + 9" text-anchor="middle">{{ focal.label }}</text>
      </g>

      <!-- Particles -->
      <g ref="partsG" :filter="`url(#${uid}-glow)`" />
    </svg>

    <div v-if="caption && scenario" class="g-flow__caption" aria-live="polite">
      <span class="g-flow__dot" />
      <strong>{{ scenario.title }}</strong>
      <span v-if="scenario.text" class="g-flow__text">{{ scenario.text }}</span>
    </div>
  </div>
</template>

<style>
.g-flow {
  width: 100%;
}
.g-flow__svg {
  display: block;
  margin-inline: auto;
  height: auto;
  border-radius: var(--g-radius-xl);
  background: radial-gradient(60% 70% at 50% 48%, #2c3a42 0%, var(--g-diagram-canvas) 70%);
}
.g-flow__zone {
  fill: none;
  stroke: var(--g-diagram-line);
  stroke-width: 1.5;
  stroke-dasharray: 8 7;
}
.g-flow__zone-label {
  fill: var(--g-diagram-muted);
  font: 500 15px var(--slidev-fonts-sans, Geist), sans-serif;
}
.g-flow__edge {
  fill: none;
  stroke: var(--g-diagram-line);
  stroke-width: 1.4;
  transition: stroke var(--g-duration-base) var(--g-easing), opacity var(--g-duration-base);
}
.g-flow__edge.is-on {
  stroke-opacity: 0.45;
}
.g-flow__edge.is-blocked {
  stroke-dasharray: 4 5;
  opacity: 0;
}
.g-flow__edge.is-blocked.is-on {
  opacity: 0.85;
  stroke-opacity: 1;
}
.g-flow__cross {
  opacity: 0;
  transition: opacity var(--g-duration-base);
}
.g-flow__cross.is-on {
  opacity: 1;
}
.g-flow__cross circle {
  fill: var(--g-diagram-canvas);
  stroke: var(--g-flow-blocked);
  stroke-width: 1.5;
}
.g-flow__cross path {
  stroke: var(--g-flow-blocked);
  stroke-width: 2;
  stroke-linecap: round;
}
.g-flow__node {
  transition: opacity var(--g-duration-base) var(--g-easing);
}
.g-flow__node.is-dim {
  opacity: 0.5;
}
.g-flow__box,
.g-flow__shape {
  fill: var(--g-diagram-node);
  stroke: var(--g-diagram-line);
  stroke-width: 1.5;
  transition: stroke var(--g-duration-base) var(--g-easing), filter var(--g-duration-base);
}
.g-flow__shape {
  stroke: var(--g-diagram-muted);
}
.g-flow__node.is-on .g-flow__box {
  stroke: var(--g-accent);
  filter: drop-shadow(0 0 10px color-mix(in srgb, var(--g-accent) 55%, transparent));
}
.g-flow__chip {
  fill: var(--g-diagram-canvas);
  stroke: var(--g-diagram-line);
}
.g-flow__label {
  fill: var(--g-diagram-ink);
  font: 500 17px var(--slidev-fonts-sans, Geist), sans-serif;
}
.g-flow__label.is-title {
  font-size: 20px;
  font-weight: 600;
}
.g-flow__sub {
  fill: var(--g-diagram-muted);
  font: 400 13px var(--slidev-fonts-sans, Geist), sans-serif;
}
.g-flow__focal-label {
  fill: var(--g-on-brand);
  font: 600 27px var(--slidev-fonts-sans, Geist), sans-serif;
  letter-spacing: -0.015em;
}
.g-flow__caption {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.75rem;
  margin-top: 0.6rem;
  font-size: 0.8rem;
  line-height: 1.4;
  color: var(--g-ink);
}
.g-flow__dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  align-self: center;
  background: var(--g-accent);
  box-shadow: 0 0 8px var(--g-accent);
  transition: background var(--g-duration-base);
}
.g-flow__text {
  color: var(--g-ink-muted);
}
</style>
