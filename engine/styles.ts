/**
 * Stylesheet of the flow diagram.
 *
 * One template serves both modes:
 * - live (in a page): values are CSS variables of the theme, with the token
 *   values as fallbacks, so the theme can restyle the diagram;
 * - static (standalone SVG file): literal values, because an SVG file opened
 *   on its own, or embedded as an image, never sees the page's CSS.
 */
import { CAPTION_FALLBACK, DIAGRAM_TOKENS, FONT_STACK, type DiagramToken } from "./tokens.js";

/**
 * @param literal - inline token values instead of CSS variables (static SVG)
 * @param accentColor - static only: colour of the lit nodes, the scenario accent
 */
export function flowCss(literal = false, accentColor: string = DIAGRAM_TOKENS["flow-pro"]): string {
  const v = (t: DiagramToken) => (literal ? DIAGRAM_TOKENS[t] : `var(--g-${t}, ${DIAGRAM_TOKENS[t]})`);
  const font = literal ? FONT_STACK : `var(--slidev-fonts-sans, ${FONT_STACK})`;
  const accent = literal ? accentColor : `var(--g-accent, ${DIAGRAM_TOKENS["flow-pro"]})`;
  // The caption is HTML next to the SVG: live mode only
  const captionCss = literal
    ? ""
    : `
.g-flow__caption { display: flex; justify-content: center; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 0.75rem; margin-top: 0.6rem; font-size: 0.8rem; line-height: 1.4; color: var(--g-ink, ${CAPTION_FALLBACK.ink}); }
.g-flow__dot { width: 0.55rem; height: 0.55rem; border-radius: 50%; align-self: center; background: ${accent}; box-shadow: 0 0 8px ${accent}; transition: background ${v("duration-base")}; }
.g-flow__text { color: var(--g-ink-muted, ${CAPTION_FALLBACK["ink-muted"]}); }`;
  return `
.g-flow { width: 100%; }
.g-flow__svg { display: block; margin-inline: auto; height: auto; }
.g-flow--live { border-radius: ${v("radius-xl")}; background: radial-gradient(60% 70% at 50% 48%, #2c3a42 0%, ${v("diagram-canvas")} 70%); }
.g-flow__zone { fill: none; stroke: ${v("diagram-line")}; stroke-width: 1.5; stroke-dasharray: 8 7; }
.g-flow__zone-label { fill: ${v("diagram-muted")}; font: 500 15px ${font}; }
.g-flow__zone-g { transition: opacity ${v("duration-base")} ${v("easing")}; }
.g-flow__zone.is-group { fill: ${v("diagram-node")}; fill-opacity: 0.3; stroke-dasharray: none; stroke-opacity: 0.6; }
.g-flow__zone-g .g-flow__zone { transition: stroke ${v("duration-base")} ${v("easing")}; }
.g-flow__zone-g.is-on .g-flow__zone { stroke: ${accent}; stroke-opacity: 0.85; }
.g-flow__zone-g.is-on .g-flow__zone-label { fill: ${v("diagram-ink")}; }
.g-flow__zone-g.is-dim { opacity: 0.5; }
.g-flow__edge { fill: none; stroke: ${v("diagram-line")}; stroke-width: 1.4; transition: stroke ${v("duration-base")} ${v("easing")}, opacity ${v("duration-base")}; }
.g-flow__edge.is-on { stroke-opacity: 0.45; }
.g-flow--static .g-flow__edge.is-on, .g-flow--still .g-flow__edge.is-on { stroke-opacity: 1; stroke-width: 2.4; }
.g-flow__edge.is-blocked { stroke-dasharray: 4 5; opacity: 0; }
.g-flow__edge.is-blocked.is-on { opacity: 0.85; stroke-opacity: 1; }
.g-flow__edge-label rect { fill: ${v("diagram-canvas")}; stroke: ${v("diagram-line")}; stroke-width: 1.2; transition: stroke ${v("duration-base")} ${v("easing")}; }
.g-flow__edge-label text { fill: ${v("diagram-muted")}; font: 500 13px ${font}; transition: fill ${v("duration-base")}; }
.g-flow__edge-label.is-on text { fill: ${v("diagram-ink")}; }
.g-flow__edge-label.is-blocked { opacity: 0; transition: opacity ${v("duration-base")}; }
.g-flow__edge-label.is-blocked.is-on { opacity: 1; }
.g-flow__cross { opacity: 0; transition: opacity ${v("duration-base")}; }
.g-flow__cross.is-on { opacity: 1; }
.g-flow__cross circle { fill: ${v("diagram-canvas")}; stroke: ${v("flow-blocked")}; stroke-width: 1.5; }
.g-flow__cross path { stroke: ${v("flow-blocked")}; stroke-width: 2; stroke-linecap: round; }
.g-flow__node { transition: opacity ${v("duration-base")} ${v("easing")}; }
.g-flow__node.is-dim { opacity: 0.5; }
.g-flow__box, .g-flow__shape { fill: ${v("diagram-node")}; stroke: ${v("diagram-line")}; stroke-width: 1.5; transition: stroke ${v("duration-base")} ${v("easing")}, filter ${v("duration-base")}; }
.g-flow__shape { stroke: ${v("diagram-muted")}; }
.g-flow__node.is-on .g-flow__box { stroke: ${accent}; filter: drop-shadow(0 0 10px color-mix(in srgb, ${accent} 55%, transparent)); }
.g-flow__box.is-back { fill-opacity: 0.7; }
.g-flow__rim { fill: none; stroke: ${v("diagram-line")}; stroke-width: 1.5; transition: stroke ${v("duration-base")} ${v("easing")}; }
.g-flow__node.is-on .g-flow__rim { stroke: ${accent}; }
.g-flow__step circle { fill: ${v("diagram-ink")}; transition: fill ${v("duration-base")} ${v("easing")}; }
.g-flow__step text { fill: ${v("on-brand")}; font: 600 14px ${font}; }
.g-flow__node.is-on .g-flow__step circle { fill: ${accent}; }
.g-flow__chip { fill: ${v("diagram-canvas")}; stroke: ${v("diagram-line")}; }
.g-flow__label { fill: ${v("diagram-ink")}; font: 500 17px ${font}; }
.g-flow__label.is-title { font-size: 20px; font-weight: 600; }
.g-flow__sub { fill: ${v("diagram-muted")}; font: 400 13px ${font}; }
.g-flow__focal-label { fill: ${v("on-brand")}; font: 600 27px ${font}; letter-spacing: -0.015em; }
@media (prefers-reduced-motion: reduce) { .g-flow * { transition: none !important; } }${captionCss}
`.trim();
}

const STYLE_ID = "g-flow-styles";

/** Adds the live stylesheet to a document once */
export function injectFlowStyles(doc: Document = document): void {
  if (doc.getElementById(STYLE_ID)) return;
  const el = doc.createElement("style");
  el.id = STYLE_ID;
  el.textContent = flowCss(false);
  doc.head.appendChild(el);
}
