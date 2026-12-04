import type { DiagramData, DiagramEdge, DiagramNode } from "../types/flow-diagram";

/**
 * Example diagram: who reaches the enterprise brain.
 * Agents stay in their sphere; only humans cross, through their pro identity.
 *
 * The left half is described once and mirrored to build the right half.
 */

const W = 1600;
const mirrorNode = (n: DiagramNode, id: string, label = n.label, sub = n.sub): DiagramNode => ({
  ...n,
  id,
  label,
  sub,
  x: W - n.x,
});

const left: DiagramNode[] = [
  { id: "pbL", label: "Personal brain", x: 180, y: 190, w: 220, h: 130, kind: "brain" },
  { id: "agL", label: "Personal agents", x: 180, y: 420, w: 220, h: 90, chips: ["pro", "agent", "ingest"] },
  { id: "empL", label: "Alice", sub: "Employee", x: 180, y: 640, kind: "person" },
  { id: "proAgL", label: "Pro agents", x: 520, y: 300, w: 200, h: 90, chips: ["pro", "agent"] },
  { id: "ssoL", label: "Pro ID", sub: "SSO", x: 520, y: 650, w: 130, h: 80 },
  { id: "indL", label: "Pro space", sub: "Alice", x: 725, y: 665, w: 140, h: 64 },
];

const right: DiagramNode[] = [
  mirrorNode(left[0], "pbR"),
  mirrorNode(left[1], "agR"),
  mirrorNode(left[2], "empR", "Bob"),
  mirrorNode(left[3], "proAgR"),
  mirrorNode(left[4], "ssoR"),
  mirrorNode(left[5], "indR", "Pro space", "Bob"),
];

const side = (suffix: "L" | "R"): DiagramEdge[] => {
  const out = suffix === "L" ? "right" : "left";
  const inn = suffix === "L" ? "left" : "right";
  const blockX = suffix === "L" ? 352 : W - 352;
  return [
    { id: `cross${suffix}`, from: `emp${suffix}`, to: `sso${suffix}`, fromSide: out, toSide: inn, bend: 0.6 },
    { id: `sso2ag${suffix}`, from: `sso${suffix}`, to: `proAg${suffix}`, fromSide: "top", toSide: "bottom", bend: 0.2 },
    { id: `sso2brain${suffix}`, from: `sso${suffix}`, to: "brain" },
    { id: `sso2ind${suffix}`, from: `sso${suffix}`, to: `ind${suffix}`, fromSide: out, toSide: inn, bend: 0.3 },
    { id: `ag2brain${suffix}`, from: `proAg${suffix}`, to: "brain", fromSide: out, bend: 0.5 },
    { id: `ag2ind${suffix}`, from: `proAg${suffix}`, to: `ind${suffix}`, fromSide: "bottom", toSide: "top" },
    { id: `emp2ag${suffix}`, from: `emp${suffix}`, to: `ag${suffix}`, fromSide: "top", toSide: "bottom", bend: 0.3 },
    { id: `ag2pb${suffix}`, from: `ag${suffix}`, to: `pb${suffix}`, fromSide: "top", toSide: "bottom", bend: 0.3 },
    { id: `block${suffix}`, from: `ag${suffix}`, to: { x: blockX, y: 410 }, fromSide: out, bend: 0.4, blocked: true },
  ];
};

export const enterpriseBrain: DiagramData = {
  width: W,
  height: 800,
  zones: [
    { id: "personalL", label: "Personal sphere", x: 40, y: 40, w: 280, h: 720 },
    { id: "pro", label: "Professional sphere", x: 360, y: 40, w: 880, h: 720 },
    { id: "personalR", label: "Personal sphere", x: 1280, y: 40, w: 280, h: 720 },
  ],
  nodes: [
    ...left,
    ...right,
    { id: "entAg", label: "Enterprise agents", x: 800, y: 125, w: 270, h: 90, chips: ["pro", "agent", "ingest"] },
    { id: "brain", label: "Enterprise brain", x: 800, y: 390, r: 112, kind: "focal" },
  ],
  edges: [
    ...side("L"),
    ...side("R"),
    { id: "ent2brain", from: "entAg", to: "brain", fromSide: "bottom", bend: 0.3 },
  ],
  scenarios: [
    {
      title: "Alice crosses with her pro identity",
      text: "She signs in through SSO; her pro agents and pro space work with the enterprise brain on her behalf.",
      flows: [
        { edge: "crossL", type: "pro" },
        { edge: "sso2agL", type: "pro" },
        { edge: "ag2brainL", type: "pro" },
        { edge: "sso2indL", type: "pro" },
        { edge: "sso2brainL", type: "pro" },
      ],
      lit: ["empL", "ssoL", "proAgL", "indL"],
    },
    {
      title: "Enterprise agents feed the brain",
      text: "Shared agents ingest company knowledge; the brain serves that context back to every pro agent.",
      flows: [
        { edge: "ent2brain", type: "agent" },
        { edge: "ag2brainL", type: "agent", reverse: true },
        { edge: "ag2brainR", type: "agent", reverse: true },
      ],
      lit: ["entAg", "proAgL", "proAgR"],
    },
    {
      title: "Bob works from his own pro space",
      text: "Same rules on the other side: Bob crosses through SSO only.",
      flows: [
        { edge: "crossR", type: "pro" },
        { edge: "sso2indR", type: "pro" },
        { edge: "sso2brainR", type: "pro" },
        { edge: "sso2agR", type: "pro" },
        { edge: "ag2indR", type: "pro" },
      ],
      lit: ["empR", "ssoR", "indR", "proAgR"],
    },
    {
      title: "Personal agents stay in their sphere",
      text: "They only feed the personal brain; any direct attempt to reach the professional sphere is blocked.",
      flows: [
        { edge: "emp2agL", type: "attention" },
        { edge: "ag2pbL", type: "attention" },
        { edge: "emp2agR", type: "attention" },
        { edge: "ag2pbR", type: "attention" },
        { edge: "blockL", type: "blocked" },
        { edge: "blockR", type: "blocked" },
      ],
      lit: ["empL", "agL", "pbL", "empR", "agR", "pbR"],
    },
  ],
};
