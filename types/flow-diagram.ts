/**
 * Data model of the FlowDiagram component.
 *
 * Coordinates are in the diagram's own units (default canvas 1600 x 800):
 * zones use their top-left corner, nodes their center.
 */

export type FlowType = "pro" | "agent" | "ingest" | "attention" | "blocked";
export type Side = "left" | "right" | "top" | "bottom";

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
  to: string | { x: number; y: number };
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
  /** Particles travel from `to` to `from` */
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
