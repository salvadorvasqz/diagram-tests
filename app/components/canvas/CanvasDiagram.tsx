"use client";

import { useEffect, useRef, useState } from "react";
import type { FlowCardData } from "../flow/FlowCard";
import { CANVAS, CARDS, EDGES, THEME, ZOOM_LIMITS, type EdgeData, edgeKey } from "../flow/diagramData";
import { EdgeMenu } from "../flow/EdgeMenu";
import {
  connectorPoint,
  isInsideCard,
  type Point,
  resolveLinks,
} from "../flow/geometry";
import {
  type Base,
  type Fonts,
  type Hit,
  type View,
  drawScene,
  hitTest,
} from "./drawFlow";

type Drag =
  | { type: "card"; id: string; dx: number; dy: number }
  | { type: "connect"; id: string; from: Point }
  | { type: "pan"; startX: number; startY: number; originX: number; originY: number }
  | null;

type Menu = { x: number; y: number; key: string };

type Actions = { remove: (key: string) => void; close: () => void };

export default function CanvasDiagram() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const actionsRef = useRef<Actions | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const fonts: Fonts = {
      sans: getComputedStyle(container).getPropertyValue("--font-geist-sans").trim() || "sans-serif",
      serif: "ui-serif, Georgia, serif",
    };

    let cards: FlowCardData[] = CARDS;
    let edges: EdgeData[] = EDGES;
    let selectedKey: string | null = null;
    let temp: { from: Point; to: Point } | null = null;
    let view: View = { x: 0, y: 0, k: 1 };
    let base: Base = { scale: 1, ox: 0, oy: 0 };
    let dpr = 1;
    let drag: Drag = null;
    let frame = 0;

    const draw = () => {
      frame = 0;
      drawScene(ctx, {
        cards,
        links: resolveLinks(cards, edges),
        selectedKey,
        temp,
        view,
        base,
        dpr,
        fonts,
      });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    // Fits the 1240×1000 design into the container, centered, like SVG `xMidYMid meet`.
    const resize = () => {
      const rect = container.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const scale = Math.min(rect.width / CANVAS.width, rect.height / CANVAS.height);
      base = {
        scale,
        ox: (rect.width - CANVAS.width * scale) / 2,
        oy: (rect.height - CANVAS.height * scale) / 2,
      };
      draw();
    };

    // Converts a pointer position into the world space of the cards.
    const toWorld = (event: MouseEvent): Point => {
      const rect = canvas.getBoundingClientRect();
      const vx = (event.clientX - rect.left - base.ox) / base.scale;
      const vy = (event.clientY - rect.top - base.oy) / base.scale;
      return { x: (vx - view.x) / view.k, y: (vy - view.y) / view.k };
    };

    const hitAt = (event: MouseEvent): Hit =>
      hitTest(toWorld(event), cards, resolveLinks(cards, edges), view.k * base.scale);

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const hit = hitAt(event);

      if (!hit) {
        drag = {
          type: "pan",
          startX: event.clientX,
          startY: event.clientY,
          originX: view.x,
          originY: view.y,
        };
      } else if (hit.type === "connect") {
        const card = cards.find((c) => c.id === hit.id);
        if (card) {
          const from = connectorPoint(card);
          drag = { type: "connect", id: hit.id, from };
          temp = { from, to: toWorld(event) };
        }
      } else if (hit.type === "card") {
        const card = cards.find((c) => c.id === hit.id);
        if (card) {
          const p = toWorld(event);
          drag = { type: "card", id: hit.id, dx: p.x - card.x, dy: p.y - card.y };
        }
      } else {
        selectedKey = hit.key;
        setMenu({ x: event.clientX, y: event.clientY, key: hit.key });
      }

      canvas.setPointerCapture(event.pointerId);
      schedule();
    };

    const onPointerMove = (event: PointerEvent) => {
      const current = drag;
      if (!current) {
        const hit = hitAt(event);
        canvas.style.cursor =
          hit?.type === "connect"
            ? "crosshair"
            : hit?.type === "card"
              ? "move"
              : hit?.type === "edge"
                ? "pointer"
                : "grab";
        return;
      }

      if (current.type === "pan") {
        view = {
          ...view,
          x: current.originX + (event.clientX - current.startX) / base.scale,
          y: current.originY + (event.clientY - current.startY) / base.scale,
        };
      } else if (current.type === "card") {
        const p = toWorld(event);
        cards = cards.map((c) =>
          c.id === current.id ? { ...c, x: p.x - current.dx, y: p.y - current.dy } : c,
        );
      } else {
        temp = { from: current.from, to: toWorld(event) };
      }
      schedule();
    };

    const onPointerUp = (event: PointerEvent) => {
      const current = drag;
      drag = null;
      if (current?.type === "connect") {
        const p = toWorld(event);
        const target = cards.find((card) => card.id !== current.id && isInsideCard(card, p));
        if (target && !edges.some((e) => e.from === current.id && e.to === target.id)) {
          edges = [...edges, { from: current.id, to: target.id }];
        }
        temp = null;
      }
      schedule();
    };

    // Zooms around the cursor, matching d3.zoom behavior.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const vx = (event.clientX - rect.left - base.ox) / base.scale;
      const vy = (event.clientY - rect.top - base.oy) / base.scale;
      const k = Math.min(ZOOM_LIMITS.max, Math.max(ZOOM_LIMITS.min, view.k * Math.pow(2, -event.deltaY * 0.002)));
      const ratio = k / view.k;
      view = {
        k,
        x: vx - (vx - view.x) * ratio,
        y: vy - (vy - view.y) * ratio,
      };
      schedule();
    };

    const actions: Actions = {
      remove: (key) => {
        edges = edges.filter((e) => edgeKey(e.from, e.to) !== key);
        selectedKey = null;
        setMenu(null);
        schedule();
      },
      close: () => {
        selectedKey = null;
        setMenu(null);
        schedule();
      },
    };
    actionsRef.current = actions;

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    document.fonts?.ready.then(schedule);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      actionsRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden ${THEME.backgroundClassName}`}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Flow diagram of cards rendered with Canvas 2D"
        className="block h-full w-full touch-none"
      />
      {menu && (
        <EdgeMenu
          x={menu.x}
          y={menu.y}
          onDelete={() => actionsRef.current?.remove(menu.key)}
          onClose={() => actionsRef.current?.close()}
        />
      )}
    </div>
  );
}
