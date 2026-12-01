"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { FlowCard, type FlowCardData, NODE_RADIUS } from "./FlowCard";
import {
  CANVAS,
  CARDS,
  EDGES,
  GRID_SIZE,
  THEME,
  ZOOM_LIMITS,
  type EdgeData,
  edgeKey,
} from "./diagramData";
import { EdgeMenu } from "./EdgeMenu";
import {
  connectorPoint,
  isInsideCard,
  type Point,
  resolveLinks,
  verticalLinkPath,
} from "./geometry";

type Menu = { x: number; y: number; key: string };

type TempLine = { from: Point; to: Point };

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

  const links = resolveLinks(cards, edges);

  useEffect(() => {
    const svg = svgRef.current;
    const viewport = viewportRef.current;
    if (!svg || !viewport) return;

    const svgSelection = d3.select(svg);
    let grabOffset: [number, number] = [0, 0];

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
          from: connectorPoint(card),
          to: { x: px, y: py },
        });
      })
      .on("end", (event) => {
        const id = event.subject.dataset.connectId;
        const [px, py] = d3.pointer(event.sourceEvent, viewport);
        const target = cardsRef.current.find(
          (card) => card.id !== id && isInsideCard(card, { x: px, y: py }),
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
      .scaleExtent([ZOOM_LIMITS.min, ZOOM_LIMITS.max])
      .on("zoom", (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        d3.select(viewport).attr("transform", event.transform.toString());
      });
    svgSelection.call(zoom);

    return () => {
      svgSelection.on(".zoom", null);
    };
  }, []);

  const removeEdge = (key: string) => {
    setEdges((prev) => prev.filter((edge) => edgeKey(edge.from, edge.to) !== key));
    setMenu(null);
  };

  return (
    <>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        className="block h-full w-full cursor-grab active:cursor-grabbing"
        role="img"
        aria-label="Flow diagram of cards"
      >
        <defs>
          <linearGradient id="flow-border" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={THEME.cardBorderFrom} />
            <stop offset="100%" stopColor={THEME.cardBorderTo} />
          </linearGradient>
          <filter id="flow-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx={0} dy={0} stdDeviation={6} floodColor="#be185d" floodOpacity={0.45} />
          </filter>
          <filter id="flow-line-glow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx={0} dy={0} stdDeviation={2} floodColor={THEME.line} floodOpacity={0.55} />
          </filter>
          <pattern id="flow-dots" width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
            <circle cx={1} cy={1} r={1} fill={THEME.dot} />
          </pattern>
          <clipPath id="node-clip" clipPathUnits="userSpaceOnUse">
            <rect x={-NODE_RADIUS * 2} y={0} width={NODE_RADIUS * 4} height={NODE_RADIUS * 2} />
          </clipPath>
        </defs>

        <rect width={CANVAS.width} height={CANVAS.height} fill="url(#flow-dots)" />

        <g ref={viewportRef}>
          <g fill="none">
            {links.map((link) => {
              const d = verticalLinkPath(link.source, link.target);
              const isSelected = menu?.key === link.key;
              return (
                <g key={link.key}>
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    cursor="pointer"
                    onClick={(event) =>
                      setMenu({ x: event.clientX, y: event.clientY, key: link.key })
                    }
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={isSelected ? THEME.lineSelected : THEME.line}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                    filter="url(#flow-line-glow)"
                    pointerEvents="none"
                  />
                </g>
              );
            })}
          </g>

          <g fill={THEME.line}>
            {links.flatMap((link) => [link.source, link.target]).map((point, index) => (
              <circle key={index} cx={point.x} cy={point.y} r={3} />
            ))}
          </g>

          <path
            d={tempLine ? verticalLinkPath(tempLine.from, tempLine.to) : ""}
            fill="none"
            stroke={THEME.line}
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
        <EdgeMenu
          x={menu.x}
          y={menu.y}
          onDelete={() => removeEdge(menu.key)}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}
