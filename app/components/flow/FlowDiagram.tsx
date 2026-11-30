"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { FlowCard, FlowCardData, HANDLE_CENTER_X, NODE_RADIUS } from "./FlowCard";

export type EdgeData = {
  from: string;
  to: string;
};

type Point = [number, number];

type EdgeLink = {
  key: string;
  source: Point;
  target: Point;
};

type Menu = { x: number; y: number; key: string };

type TempLine = { from: Point; to: Point };

export const CANVAS = { width: 1240, height: 1000 };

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

const linkPath = d3.linkVertical<EdgeLink, Point>();

export default function FlowDiagram() {
  const svgRef = useRef<SVGSVGElement>(null);
  const viewportRef = useRef<SVGGElement>(null);
  const [cards, setCards] = useState<FlowCardData[]>(CARDS);
  const [edges, setEdges] = useState<EdgeData[]>(EDGES);
  const [tempLine, setTempLine] = useState<TempLine | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);

  // Keeps each card's height equal to its rendered content height.
  const handleCardResize = useCallback((id: string, height: number) => {
    setCards((prev) =>
      prev.some((c) => c.id === id && c.height !== height)
        ? prev.map((c) => (c.id === id ? { ...c, height } : c))
        : prev,
    );
  }, []);

  // d3 handlers are bound once, so they read the latest cards through this ref.
  const cardsRef = useRef(cards);
  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  const links: EdgeLink[] = edges.flatMap(({ from, to }) => {
    const source = cards.find((card) => card.id === from);
    const target = cards.find((card) => card.id === to);
    if (!source || !target) return [];
    return [
      {
        key: `${from}->${to}`,
        source: [source.x + source.width / 2, source.y + source.height],
        target: [target.x + HANDLE_CENTER_X, target.y],
      },
    ];
  });

  useEffect(() => {
    const svg = svgRef.current;
    const viewport = viewportRef.current;
    if (!svg || !viewport) return;

    const svgSelection = d3.select(svg);
    let grabOffset: Point = [0, 0];

    const cardDrag = d3
      .drag<SVGGElement, unknown, SVGGElement | null>()
      .subject((event) => {
        const target = event.sourceEvent.target;
        return target instanceof Element
          ? target.closest<SVGGElement>("g[data-card-id]")
          : null;
      })
      .on("start", (event) => {
        const card = cardsRef.current.find((c) => c.id === event.subject.dataset.cardId);
        if (!card) return;
        const [px, py] = d3.pointer(event.sourceEvent, viewport);
        grabOffset = [px - card.x, py - card.y];
      })
      .on("drag", (event) => {
        const id = event.subject.dataset.cardId;
        const [px, py] = d3.pointer(event.sourceEvent, viewport);
        const x = px - grabOffset[0];
        const y = py - grabOffset[1];
        setCards((prev) => prev.map((c) => (c.id === id ? { ...c, x, y } : c)));
      });

    const connectDrag = d3
      .drag<SVGGElement, unknown, SVGGElement | null>()
      .subject((event) => {
        const target = event.sourceEvent.target;
        return target instanceof Element
          ? target.closest<SVGGElement>("g[data-connect-id]")
          : null;
      })
      .on("drag", (event) => {
        const card = cardsRef.current.find((c) => c.id === event.subject.dataset.connectId);
        if (!card) return;
        const [px, py] = d3.pointer(event.sourceEvent, viewport);
        setTempLine({
          from: [card.x + card.width / 2, card.y + card.height],
          to: [px, py],
        });
      })
      .on("end", (event) => {
        const id = event.subject.dataset.connectId;
        const [px, py] = d3.pointer(event.sourceEvent, viewport);
        const target = cardsRef.current.find(
          (card) =>
            card.id !== id &&
            px >= card.x &&
            px <= card.x + card.width &&
            py >= card.y &&
            py <= card.y + card.height,
        );
        if (target && id) {
          const from = id;
          const to = target.id;
          setEdges((prev) =>
            prev.some((edge) => edge.from === from && edge.to === to)
              ? prev
              : [...prev, { from, to }],
          );
        }
        setTempLine(null);
      });

    svgSelection.selectAll<SVGGElement, unknown>("g[data-card-id]").call(cardDrag);
    svgSelection.selectAll<SVGGElement, unknown>("g[data-connect-id]").call(connectDrag);

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 2])
      .on("zoom", (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        d3.select(viewport).attr("transform", event.transform.toString());
      });
    svgSelection.call(zoom);

    return () => {
      svgSelection.on(".zoom", null);
    };
  }, []);

  const removeEdge = (key: string) => {
    setEdges((prev) => prev.filter((edge) => `${edge.from}->${edge.to}` !== key));
    setMenu(null);
  };

  return (
    <>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        className="block h-screen w-screen cursor-grab active:cursor-grabbing"
        role="img"
        aria-label="Diagrama de flujo de tarjetas"
      >
        <defs>
          <linearGradient id="flow-border" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
          <filter id="flow-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx={0} dy={0} stdDeviation={6} floodColor="#be185d" floodOpacity={0.45} />
          </filter>
          <filter id="flow-line-glow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx={0} dy={0} stdDeviation={2} floodColor="#00d5c5" floodOpacity={0.55} />
          </filter>
          <pattern id="flow-dots" width={28} height={28} patternUnits="userSpaceOnUse">
            <circle cx={1} cy={1} r={1} fill="rgba(255,255,255,0.09)" />
          </pattern>
          <clipPath id="node-clip" clipPathUnits="userSpaceOnUse">
            <rect x={-NODE_RADIUS * 2} y={0} width={NODE_RADIUS * 4} height={NODE_RADIUS * 2} />
          </clipPath>
        </defs>

        <rect width={CANVAS.width} height={CANVAS.height} fill="url(#flow-dots)" />

        <g ref={viewportRef}>
          <g fill="none">
            {links.map((link) => (
              <g key={link.key}>
                <path
                  d={linkPath(link) ?? ""}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  cursor="pointer"
                  onClick={(event) =>
                    setMenu({ x: event.clientX, y: event.clientY, key: link.key })
                  }
                />
                <path
                  d={linkPath(link) ?? ""}
                  fill="none"
                  stroke={menu?.key === link.key ? "#b8fff7" : "#00d5c5"}
                  strokeWidth={menu?.key === link.key ? 2.5 : 1.5}
                  filter="url(#flow-line-glow)"
                  pointerEvents="none"
                />
              </g>
            ))}
          </g>

          <g fill="#00d5c5">
            {links.flatMap((link) => [link.source, link.target]).map(([cx, cy], index) => (
              <circle key={index} cx={cx} cy={cy} r={3} />
            ))}
          </g>

          <path
            d={tempLine ? (linkPath({ key: "temp", source: tempLine.from, target: tempLine.to }) ?? "") : ""}
            fill="none"
            stroke="#00d5c5"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            pointerEvents="none"
            display={tempLine ? undefined : "none"}
          />

          <g>
            {cards.map((card) => (
              <FlowCard key={card.id} card={card} onResize={handleCardResize} />
            ))}
          </g>
        </g>
      </svg>
      {menu && (
        <>
          <button
            type="button"
            aria-label="Close edge menu"
            className="fixed inset-0 z-10 cursor-default border-0 bg-transparent p-0"
            onClick={() => setMenu(null)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setMenu(null);
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              setMenu(null);
            }}
          />
          <div
            className="fixed z-20 min-w-40 rounded-md border border-zinc-700 bg-zinc-900 py-1 text-sm text-zinc-100 shadow-lg"
            style={{ left: menu.x, top: menu.y }}
          >
            <button
              type="button"
              className="block w-full cursor-pointer px-3 py-1.5 text-left hover:bg-zinc-800"
              onClick={() => removeEdge(menu.key)}
            >
              Delete Edge
            </button>
          </div>
        </>
      )}
    </>
  );
}
