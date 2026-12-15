/**
 * Layouts and validation.
 *
 * The same diagram is placed by hand once per format: a 2:1 slide does not
 * read in a 4:5 post. applyLayout() merges a source (structure, texts,
 * scenarios) with one layout (canvas size, positions, routing) into
 * renderable DiagramData. validateDiagram() reports broken references before
 * anything is rendered.
 */
import { FLOW_TYPES, FOCAL_TONES } from "./tokens.js";
import type { DiagramData, DiagramLayout, DiagramNode, DiagramSource, DiagramZone } from "./types.js";

export class DiagramError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid diagram:\n- ${problems.join("\n- ")}`);
    this.name = "DiagramError";
  }
}

/**
 * Applies a layout to a source. Without a layout, the source must already carry
 * every position. Throws a DiagramError listing every unplaced element or
 * unknown id, so a layout is fixed in one pass.
 */
export function applyLayout(source: DiagramSource, layout?: DiagramLayout): DiagramData {
  const problems: string[] = [];
  const nodeIds = new Set(source.nodes.map((n) => n.id));
  const zoneIds = new Set((source.zones ?? []).map((z) => z.id));
  const edgeIds = new Set(source.edges.map((e) => e.id));

  if (layout) {
    for (const id of Object.keys(layout.nodes)) if (!nodeIds.has(id)) problems.push(`layout places unknown node "${id}"`);
    for (const id of Object.keys(layout.zones ?? {})) if (!zoneIds.has(id)) problems.push(`layout places unknown zone "${id}"`);
    for (const id of Object.keys(layout.edges ?? {})) if (!edgeIds.has(id)) problems.push(`layout routes unknown edge "${id}"`);
  }

  const nodes = source.nodes.map((n): DiagramNode => {
    const p = layout?.nodes[n.id];
    const merged = { ...n, ...p };
    if (typeof merged.x !== "number" || typeof merged.y !== "number") problems.push(`node "${n.id}" has no position`);
    return merged as DiagramNode;
  });

  const zones = source.zones?.map((z): DiagramZone => {
    const p = layout?.zones?.[z.id];
    const merged = { ...z, ...p };
    if ([merged.x, merged.y, merged.w, merged.h].some((v) => typeof v !== "number"))
      problems.push(`zone "${z.id}" has no position or size`);
    return merged as DiagramZone;
  });

  const edges = source.edges.map((e) => {
    const r = layout?.edges?.[e.id];
    if (!r) return e;
    const { to, ...routing } = r;
    if (to && typeof e.to === "string") problems.push(`layout gives an end point to edge "${e.id}", which ends on a node`);
    return { ...e, ...routing, ...(to && typeof e.to !== "string" ? { to } : {}) };
  });

  if (problems.length) throw new DiagramError(problems);
  return {
    ...source,
    width: layout?.width ?? source.width,
    height: layout?.height ?? source.height,
    zones,
    nodes,
    edges,
  };
}

/**
 * Checks the references of a diagram: unique ids, edges between known nodes,
 * scenarios on known edges, nodes and zones, known flow types and focal tones,
 * at most one focal node.
 * Returns the list of problems (empty when the diagram is valid).
 */
export function validateDiagram(data: DiagramData | DiagramSource): string[] {
  const problems: string[] = [];
  const dup = (kind: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) problems.push(`duplicate ${kind} id "${id}"`);
      seen.add(id);
    }
    return seen;
  };
  const nodes = dup("node", data.nodes.map((n) => n.id));
  const zones = dup("zone", (data.zones ?? []).map((z) => z.id));
  const edges = dup("edge", data.edges.map((e) => e.id));
  const types = new Set<string>(FLOW_TYPES);

  if (data.nodes.filter((n) => n.kind === "focal").length > 1) problems.push("more than one focal node");
  for (const n of data.nodes) {
    for (const c of n.chips ?? []) if (!types.has(c)) problems.push(`node "${n.id}" has an unknown chip type "${c}"`);
    if (n.tone !== undefined && !Object.hasOwn(FOCAL_TONES, n.tone)) problems.push(`node "${n.id}" has an unknown tone "${n.tone}"`);
  }

  for (const e of data.edges) {
    if (!nodes.has(e.from)) problems.push(`edge "${e.id}" starts from unknown node "${e.from}"`);
    if (typeof e.to === "string" && !nodes.has(e.to)) problems.push(`edge "${e.id}" ends on unknown node "${e.to}"`);
  }

  if (!data.scenarios.length) problems.push("no scenario");
  data.scenarios.forEach((s, i) => {
    const where = `scenario ${i + 1} ("${s.title}")`;
    for (const f of s.flows) {
      if (!edges.has(f.edge)) problems.push(`${where} uses unknown edge "${f.edge}"`);
      if (!types.has(f.type)) problems.push(`${where} uses unknown flow type "${f.type}"`);
    }
    for (const id of s.lit ?? []) if (!nodes.has(id)) problems.push(`${where} lights unknown node "${id}"`);
    for (const id of s.zones ?? []) if (!zones.has(id)) problems.push(`${where} lights unknown zone "${id}"`);
  });
  return problems;
}
