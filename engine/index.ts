/**
 * Gravitek flow diagram engine, framework-free.
 *
 * - renderSvg(): SVG markup of one scenario, static (a standalone file) or live
 * - mountFlow(): animated diagram in a page (particles, autoplay, steps)
 * - applyLayout() / validateDiagram(): one manual layout per format, reference checks
 *
 * The Slidev component FlowDiagram.vue is a thin wrapper around mountFlow().
 */
export * from "./types.js";
export { DIAGRAM_TOKENS, FLOW_TYPES, FOCAL_TONES, FONT_STACK, flowColor } from "./tokens.js";
export { anchor, canvasSize, edgeGeometry, focalPath, nodeMap, nodeSize } from "./geometry.js";
export { DiagramError, applyLayout, validateDiagram } from "./layout.js";
export { flowCss, injectFlowStyles } from "./styles.js";
export { renderSvg, scenarioState, zoneStateClass, type RenderMode, type RenderOptions, type ScenarioState } from "./svg.js";
export { mountFlow, seededRandom, type FlowController, type MountOptions } from "./live.js";
