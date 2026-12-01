import * as d3 from "d3";
import { HANDLE_CENTER_X, type FlowCardData } from "./FlowCard";
import { type EdgeData, edgeKey } from "./diagramData";

export type Point = { x: number; y: number };

export type Link = {
  key: string;
  source: Point;
  target: Point;
};

type LinkEnds = { source: Point; target: Point };

const linkPath = d3.linkVertical<LinkEnds, Point>().x((p) => p.x).y((p) => p.y);

// Vertical cubic curve shared by every renderer, so all diagrams draw identical edges.
export function verticalLinkPath(source: Point, target: Point): string {
  return linkPath({ source, target }) ?? "";
}

// The connector sits at the bottom center of a card.
export function connectorPoint(card: FlowCardData): Point {
  return { x: card.x + card.width / 2, y: card.y + card.height };
}

export function isInsideCard(card: FlowCardData, point: Point): boolean {
  return (
    point.x >= card.x &&
    point.x <= card.x + card.width &&
    point.y >= card.y &&
    point.y <= card.y + card.height
  );
}

export function resolveLinks(cards: FlowCardData[], edges: EdgeData[]): Link[] {
  return edges.flatMap(({ from, to }) => {
    const source = cards.find((card) => card.id === from);
    const target = cards.find((card) => card.id === to);
    if (!source || !target) return [];
    return [
      {
        key: edgeKey(from, to),
        source: connectorPoint(source),
        target: { x: target.x + HANDLE_CENTER_X, y: target.y },
      },
    ];
  });
}
