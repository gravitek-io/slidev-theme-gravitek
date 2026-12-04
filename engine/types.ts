/**
 * Data model of the Gravitek flow diagram engine.
 *
 * A diagram is made of dashed zones (trust boundaries), nodes, edges between
 * nodes, and scenarios. Each scenario lights some nodes and sends flows along
 * some edges, coloured by flow type.
 *
 * Coordinates are in the diagram's own units (default canvas 1600 x 800):
 * zones use their top-left corner, nodes their center.
 */

/** Flow types, one colour each: see DIAGRAM_TOKENS in tokens.ts */
export type FlowType = "pro" | "agent" | "ingest" | "attention" | "blocked";
export type Side = "left" | "right" | "top" | "bottom";
export type Point = { x: number; y: number };

export interface DiagramZone {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DiagramNode {
  id: string;
  label: string;
  /** Second, muted line under the label */
  sub?: string;
  x: number;
  y: number;
  /** Box size; defaults to 200 x 80 (focal: radius 110) */
  w?: number;
  h?: number;
  /**
   * box: rounded box (default) · person: a human figure · focal: the breathing
   * central shape, one per diagram · brain: a box with a small orb (a store)
   */
  kind?: "box" | "person" | "focal" | "brain";
  /** Small coloured chips in the box, one per flow type (e.g. a group of agents) */
  chips?: FlowType[];
  /** Radius of a focal node */
  r?: number;
}

export interface DiagramEdge {
  id: string;
  from: string;
  /** A node id, or a point (for a flow that stops at a boundary) */
  to: string | Point;
  fromSide?: Side;
  toSide?: Side;
  /** Curvature multiplier, 1 by default; 0 draws a straight line */
  bend?: number;
  /** Hidden unless a scenario uses it, drawn dashed in the blocked colour with a cross at its end */
  blocked?: boolean;
}

export interface ScenarioFlow {
  edge: string;
  type: FlowType;
  /** The flow travels from `to` to `from` */
  reverse?: boolean;
}

export interface DiagramScenario {
  title: string;
  text?: string;
  flows: ScenarioFlow[];
  /** Nodes highlighted in this scenario; the others are dimmed */
  lit?: string[];
}

export interface DiagramData {
  width?: number;
  height?: number;
  zones?: DiagramZone[];
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  scenarios: DiagramScenario[];
}

// ---------- Layouts: one manual placement per output format ----------

/** Position (and optionally size or shorter text) of a node in one layout */
export interface NodePlacement {
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
  /** Overrides the label in this layout, e.g. a shorter one for a narrow format */
  label?: string;
  sub?: string;
}

export interface ZonePlacement {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

/** Routing of an edge in one layout */
export interface EdgeRouting {
  fromSide?: Side;
  toSide?: Side;
  bend?: number;
  /** End point, for an edge that stops at a boundary instead of a node */
  to?: Point;
}

/**
 * A manual layout of a diagram for one format (16:9 slide, 4:5 post, 1:1...).
 * It replaces the canvas size and every position of the source.
 */
export interface DiagramLayout {
  width: number;
  height: number;
  nodes: Record<string, NodePlacement>;
  zones?: Record<string, ZonePlacement>;
  edges?: Record<string, EdgeRouting>;
}

/**
 * A diagram whose positions may come from a layout: same as DiagramData,
 * but nodes and zones may omit their coordinates.
 */
export interface DiagramSource extends Omit<DiagramData, "nodes" | "zones"> {
  zones?: (Omit<DiagramZone, "x" | "y" | "w" | "h"> & Partial<Pick<DiagramZone, "x" | "y" | "w" | "h">>)[];
  nodes: (Omit<DiagramNode, "x" | "y"> & Partial<Pick<DiagramNode, "x" | "y">>)[];
}
