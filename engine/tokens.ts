/**
 * Design tokens the engine needs, with their values.
 *
 * styles/tokens.css stays the source of truth for the theme: inside Slidev the
 * CSS variables win over these values. The engine uses them as fallbacks when
 * it runs outside the theme (a standalone page) and inlines them in static
 * SVG, which cannot rely on external CSS. A unit test checks that every value
 * here matches tokens.css.
 */
import type { FlowType } from "./types.js";

export const FLOW_TYPES: readonly FlowType[] = ["pro", "agent", "ingest", "attention", "blocked"];

/** Variables of styles/tokens.css (without the `--g-` prefix) used by diagrams */
export const DIAGRAM_TOKENS = {
  "diagram-canvas": "#26333b",
  "diagram-node": "#35454f",
  "diagram-line": "#4a5d69",
  "diagram-ink": "#e8eef1",
  "diagram-muted": "#9aabb5",
  "flow-pro": "#45ba6b",
  "flow-agent": "#b98bff",
  "flow-ingest": "#4cc3d9",
  "flow-attention": "#f5b841",
  "flow-blocked": "#f2706b",
  "on-brand": "#0e1418",
  "radius-xl": "24px",
  "duration-base": "400ms",
  easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
} as const;

export type DiagramToken = keyof typeof DIAGRAM_TOKENS;

/** Light-mode text colours, used by the caption when the page sets no theme */
export const CAPTION_FALLBACK = {
  ink: "#0e1418",
  "ink-muted": "#5c6e78",
} as const;

export const FONT_STACK = `Geist, "Geist Fallback", system-ui, -apple-system, "Segoe UI", sans-serif`;

export const flowColor = (t: FlowType): string => DIAGRAM_TOKENS[`flow-${t}`];
