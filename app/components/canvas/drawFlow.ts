import { NODE_RADIUS, HANDLE_CENTER_X, type FlowCardData } from "../flow/FlowCard";
import { CANVAS, GRID_SIZE, THEME } from "../flow/diagramData";
import { connectorPoint, isInsideCard, type Link, type Point } from "../flow/geometry";

export type View = { x: number; y: number; k: number };
export type Base = { scale: number; ox: number; oy: number };
export type Fonts = { sans: string; serif: string };

export type Scene = {
  cards: FlowCardData[];
  links: Link[];
  selectedKey: string | null;
  temp: { from: Point; to: Point } | null;
  view: View;
  base: Base;
  dpr: number;
  fonts: Fonts;
};

export type Hit =
  | { type: "connect"; id: string }
  | { type: "card"; id: string }
  | { type: "edge"; key: string }
  | null;

const CONNECTOR_HIT_RADIUS = 14;
const EDGE_HIT_PX = 7;
const EDGE_SAMPLES = 40;
const CARD_PAD_X = 34;
const CARD_PAD_TOP = 24;
const FOOTER_HEIGHT = 31;

function sampleCurve(from: Point, to: Point, t: number): Point {
  // Same cubic curve as d3.linkVertical: vertical tangents at both ends.
  const midY = (from.y + to.y) / 2;
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * from.x + b * from.x + c * to.x + d * to.x,
    y: a * from.y + b * midY + c * midY + d * to.y,
  };
}

function tracePath(ctx: CanvasRenderingContext2D, from: Point, to: Point) {
  const midY = (from.y + to.y) / 2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.bezierCurveTo(from.x, midY, to.x, midY, to.x, to.y);
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq
    ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq))
    : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function distanceToLink(p: Point, link: Link): number {
  let min = Infinity;
  let previous = sampleCurve(link.source, link.target, 0);
  for (let i = 1; i <= EDGE_SAMPLES; i++) {
    const next = sampleCurve(link.source, link.target, i / EDGE_SAMPLES);
    min = Math.min(min, distanceToSegment(p, previous, next));
    previous = next;
  }
  return min;
}

// `pxPerUnit` is the on-screen size of one world unit, so the hit tolerance stays in CSS pixels.
export function hitTest(
  p: Point,
  cards: FlowCardData[],
  links: Link[],
  pxPerUnit: number,
): Hit {
  // Later cards are drawn on top, so they are tested first.
  for (let i = cards.length - 1; i >= 0; i--) {
    const card = cards[i];
    const anchor = connectorPoint(card);
    if (p.y >= anchor.y && Math.hypot(p.x - anchor.x, p.y - anchor.y) <= CONNECTOR_HIT_RADIUS) {
      return { type: "connect", id: card.id };
    }
    if (isInsideCard(card, p)) {
      return { type: "card", id: card.id };
    }
  }

  const limit = EDGE_HIT_PX / pxPerUnit;
  let best: { key: string; distance: number } | null = null;
  for (const link of links) {
    const distance = distanceToLink(p, link);
    if (distance <= limit && (!best || distance < best.distance)) {
      best = { key: link.key, distance };
    }
  }
  return best ? { type: "edge", key: best.key } : null;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Greedy word wrap; the context font must already be set.
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Draws lines centered in rows of `lineHeight` and returns the y below the block.
function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
): number {
  lines.forEach((line, index) => ctx.fillText(line, x, y + lineHeight * (index + 0.5)));
  return y + lines.length * lineHeight;
}

// Canvas has no letter-spacing support in every browser, so spacing is applied per character.
function drawSpaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  let cursor = x;
  for (const char of text) {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + spacing;
  }
}

function drawCard(ctx: CanvasRenderingContext2D, card: FlowCardData, fonts: Fonts, shadow: number) {
  const { width: w, height: h } = card;
  ctx.save();
  ctx.translate(card.x, card.y);

  roundedRect(ctx, 0, 0, w, h, 4);
  ctx.shadowColor = THEME.cardGlow;
  ctx.shadowBlur = 12 * shadow;
  ctx.fillStyle = THEME.cardBackground;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;

  const border = ctx.createLinearGradient(0, 0, w, 0);
  border.addColorStop(0, THEME.cardBorderFrom);
  border.addColorStop(1, THEME.cardBorderTo);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const textWidth = w - CARD_PAD_X * 2;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let y = CARD_PAD_TOP;

  ctx.font = `9px ${fonts.sans}`;
  ctx.fillStyle = "#a1a1aa";
  drawSpaced(ctx, card.tag.toUpperCase(), CARD_PAD_X, y + 6, 1.8);
  y += 12 + 11;

  ctx.font = `28px ${fonts.serif}`;
  ctx.fillStyle = "#ffe4e6";
  y = drawLines(ctx, wrap(ctx, card.title, textWidth), CARD_PAD_X, y, 35) + 11;

  ctx.font = `14px ${fonts.sans}`;
  ctx.fillStyle = "#f4f4f5";
  y = drawLines(ctx, wrap(ctx, card.description, textWidth), CARD_PAD_X, y, 19.25);

  for (const item of card.items) {
    y += 8;
    ctx.font = `13px ${fonts.sans}`;
    ctx.fillStyle = "#f4f4f5";
    y = drawLines(ctx, wrap(ctx, item.label, textWidth), CARD_PAD_X, y, 16);
    ctx.font = `11px ${fonts.sans}`;
    ctx.fillStyle = "#71717a";
    y = drawLines(ctx, wrap(ctx, item.detail, textWidth), CARD_PAD_X, y, 13);
  }

  if (card.sources !== undefined) {
    const footerY = h - FOOTER_HEIGHT;
    ctx.beginPath();
    ctx.moveTo(24, footerY + 0.5);
    ctx.lineTo(w - 24, footerY + 0.5);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `11px ${fonts.sans}`;
    ctx.fillStyle = "#a1a1aa";
    const middle = footerY + FOOTER_HEIGHT / 2;
    const arrow = "›";
    ctx.fillText(arrow, 44, middle);
    ctx.fillText(`${card.sources} sources`, 44 + ctx.measureText(arrow).width + 8, middle);
  }

  // ✓ handle sitting on the top edge, at the left.
  const handleX = HANDLE_CENTER_X - 12;
  const handleY = -12;
  const handleFill = ctx.createLinearGradient(handleX, handleY, handleX + 24, handleY + 24);
  handleFill.addColorStop(0, "#8b5cf6");
  handleFill.addColorStop(1, "#6d28d9");
  roundedRect(ctx, handleX, handleY, 24, 24, 6);
  ctx.shadowColor = "rgba(139, 92, 246, 0.6)";
  ctx.shadowBlur = 10 * shadow;
  ctx.fillStyle = handleFill;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.font = `bold 12px ${fonts.sans}`;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText("✓", HANDLE_CENTER_X, handleY + 12);

  // Connector is clipped so only the lower half of the ring shows below the card.
  const cx = w / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 24, h, 48, 24);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(cx, h, NODE_RADIUS, 0, Math.PI * 2);
  ctx.shadowColor = "rgba(0, 213, 197, 0.55)";
  ctx.shadowBlur = 4 * shadow;
  ctx.strokeStyle = "#00d5c5";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(cx, h, 6, 0, Math.PI * 2);
  ctx.fillStyle = "#00d5c5";
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { cards, links, selectedKey, temp, view, base, dpr, fonts } = scene;
  const { width, height } = ctx.canvas;
  const worldScale = base.scale * view.k;
  // Shadow blur is in device pixels and ignores the transform, so it is scaled by hand.
  const shadow = dpr * worldScale;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Dot grid stays fixed while the diagram pans and zooms, as in the D3 version.
  ctx.setTransform(dpr * base.scale, 0, 0, dpr * base.scale, dpr * base.ox, dpr * base.oy);
  ctx.fillStyle = THEME.dot;
  ctx.beginPath();
  for (let gy = 0; gy < CANVAS.height; gy += GRID_SIZE) {
    for (let gx = 0; gx < CANVAS.width; gx += GRID_SIZE) {
      ctx.moveTo(gx + 2, gy + 1);
      ctx.arc(gx + 1, gy + 1, 1, 0, Math.PI * 2);
    }
  }
  ctx.fill();

  ctx.setTransform(
    dpr * worldScale,
    0,
    0,
    dpr * worldScale,
    dpr * (base.ox + base.scale * view.x),
    dpr * (base.oy + base.scale * view.y),
  );

  for (const link of links) {
    const selected = link.key === selectedKey;
    tracePath(ctx, link.source, link.target);
    ctx.shadowColor = THEME.lineGlow;
    ctx.shadowBlur = 4 * shadow;
    ctx.strokeStyle = selected ? THEME.lineSelected : THEME.line;
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
  }
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;

  ctx.fillStyle = THEME.line;
  for (const link of links) {
    for (const point of [link.source, link.target]) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (temp) {
    tracePath(ctx, temp.from, temp.to);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = THEME.line;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const card of cards) {
    drawCard(ctx, card, fonts, shadow);
  }
}
