import type { FlowCardData } from "./FlowCard";

export type EdgeData = {
  from: string;
  to: string;
};

export const CANVAS = { width: 1240, height: 1000 };

export const THEME = {
  backgroundClassName:
    "bg-[radial-gradient(90%_90%_at_50%_0%,#1b1030_0%,#06060a_100%)]",
  cardBackground: "#1c1b20",
  cardBorderFrom: "#8b5cf6",
  cardBorderTo: "#ef4444",
  cardGlow: "rgba(190, 24, 93, 0.45)",
  line: "#00d5c5",
  lineSelected: "#b8fff7",
  lineGlow: "rgba(0, 213, 197, 0.55)",
  dot: "rgba(255, 255, 255, 0.09)",
} as const;

export const GRID_SIZE = 28;
export const ZOOM_LIMITS = { min: 0.5, max: 2 } as const;

const LOREM = "Lorem ipsum dolor additional information";

export const CARDS: FlowCardData[] = [
  {
    id: "final-pressure-test",
    x: 464,
    y: 30,
    width: 364,
    height: 153,
    tag: "Version 01 completed",
    title: "Final pressure test",
    description: LOREM,
    items: [],
    sources: 12,
  },
  {
    id: "future-back",
    x: 40,
    y: 260,
    width: 364,
    height: 358,
    tag: "Version 01 completed",
    title: "Future back provocations",
    description:
      "Generate strategic provocations more ambitious than a present-day extrapolation would produce.",
    items: [
      { label: "Personas seated", detail: LOREM },
      { label: "Synthetic scenarios", detail: LOREM },
      { label: "Options assessment", detail: LOREM },
    ],
    sources: 12,
  },
  {
    id: "perfect-analogy",
    x: 464,
    y: 260,
    width: 364,
    height: 323,
    tag: "Version 01 completed",
    title: "Perfect analogy",
    description:
      "Surface companies that faced a comparable strategic inflection point inside or outside the client's industry.",
    items: [
      { label: "Poetic decomposition", detail: LOREM },
      { label: "Quantum comparative engine", detail: LOREM },
      { label: "Early warning signals", detail: LOREM },
    ],
    sources: 12,
  },
  {
    id: "gear-up",
    x: 888,
    y: 260,
    width: 364,
    height: 367,
    tag: "Version 01 completed",
    title: "Gear up for change",
    description:
      "Assess the client's financial capacity and organizational readiness to actually execute change.",
    items: [
      { label: "Current state assessment", detail: LOREM },
      { label: "Tech & data analysis", detail: LOREM },
      { label: "Financial leverage and headroom", detail: LOREM },
      { label: "Strengths and weaknesses", detail: LOREM },
    ],
    sources: 12,
  },
  {
    id: "winning-capabilities",
    x: 252,
    y: 720,
    width: 364,
    height: 235,
    tag: "Version 01 completed",
    title: "Winning capabilities",
    description:
      "Synthesize the capabilities, workforce, and functional strength the client would need to actually win",
    items: [{ label: "Central question", detail: LOREM }],
    sources: 12,
  },
  {
    id: "gameboard-dynamics",
    x: 676,
    y: 720,
    width: 364,
    height: 235,
    tag: "Version 01 completed",
    title: "Gameboard dynamics",
    description:
      "Map the competitive gameboard: who the real players are and how they're grouped, which incumbents are financially vulnerable",
    items: [{ label: "Financial vulnerability", detail: LOREM }],
    sources: 12,
  },
];

export const EDGES: EdgeData[] = [
  { from: "final-pressure-test", to: "future-back" },
  { from: "final-pressure-test", to: "perfect-analogy" },
  { from: "final-pressure-test", to: "gear-up" },
  { from: "future-back", to: "winning-capabilities" },
  { from: "future-back", to: "gameboard-dynamics" },
  { from: "perfect-analogy", to: "winning-capabilities" },
  { from: "perfect-analogy", to: "gameboard-dynamics" },
  { from: "gear-up", to: "winning-capabilities" },
  { from: "gear-up", to: "gameboard-dynamics" },
];

export const edgeKey = (from: string, to: string) => `${from}->${to}`;
