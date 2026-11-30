"use client";

import { useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { dia, shapes } from "@joint/core";
import {
  FlowCardContent,
  type FlowCardData,
  HANDLE_CENTER_X,
  NODE_RADIUS,
} from "../flow/FlowCard";
import { CANVAS, CARDS, EDGES } from "../flow/FlowDiagram";

const SVG_NS = "http://www.w3.org/2000/svg";
const CARD_WIDTH = 364;
const LINE_COLOR = "#00d5c5";
const SELECTED_LINE_COLOR = "#b8fff7";
const MIN_SCALE = 0.25;
const MAX_SCALE = 2;

type Menu = { x: number; y: number; id: string };

function glow(color: string, blur: number, opacity: number) {
  return { name: "dropShadow" as const, args: { dx: 0, dy: 0, blur, color, opacity } };
}

// Card rendered as a JointJS element. The HTML content is mounted into the
// `content` foreignObject by mountCards, so the markup stays in React.
const CardElement = dia.Element.define(
  "flow.Card",
  {
    attrs: {
      body: {
        width: "calc(w)",
        height: "calc(h)",
        rx: 4,
        ry: 4,
        fill: "#1c1b20",
        stroke: "url(#flow-border)",
        strokeWidth: 1.5,
        filter: glow("#be185d", 6, 0.45),
      },
      content: { width: "calc(w)", height: "calc(h)", overflow: "visible" },
      ring: {
        ref: "body",
        refCx: "50%",
        refCy: "100%",
        r: NODE_RADIUS,
        fill: "none",
        stroke: LINE_COLOR,
        strokeWidth: 2,
        "clip-path": "url(#flow-lower-half)",
        filter: glow(LINE_COLOR, 2, 0.55),
      },
      dot: {
        ref: "body",
        refCx: "50%",
        refCy: "100%",
        r: 6,
        fill: LINE_COLOR,
        stroke: "none",
      },
      hit: {
        ref: "body",
        refCx: "50%",
        refCy: "100%",
        r: NODE_RADIUS,
        fill: "transparent",
        stroke: "none",
        magnet: true,
        cursor: "crosshair",
        "clip-path": "url(#flow-lower-half)",
      },
    },
  },
  {
    markup: [
      { tagName: "rect", selector: "body" },
      { tagName: "foreignObject", selector: "content" },
      { tagName: "circle", selector: "ring" },
      { tagName: "circle", selector: "dot" },
      { tagName: "circle", selector: "hit" },
    ],
  },
);

function createLink() {
  return new shapes.standard.Link({
    connector: { name: "smooth" },
    attrs: {
      line: {
        stroke: LINE_COLOR,
        strokeWidth: 1.5,
        filter: glow(LINE_COLOR, 2, 0.55),
        sourceMarker: { type: "none" },
        targetMarker: { type: "none" },
      },
      wrapper: { strokeWidth: 14, cursor: "pointer" },
    },
  });
}

// Lines start at the connector's center and end at the card's ✓ handle.
function applyEnds(link: dia.Link, sourceId: string, targetId: string) {
  link.source({ id: sourceId, selector: "hit", anchor: { name: "center" } });
  link.target({
    id: targetId,
    anchor: { name: "topLeft", args: { dx: HANDLE_CENTER_X } },
  });
}

// Gradient and clip path referenced by the card and connector attributes.
function addSvgDefs(svg: SVGSVGElement) {
  const defs = document.createElementNS(SVG_NS, "defs");

  const gradient = document.createElementNS(SVG_NS, "linearGradient");
  gradient.id = "flow-border";
  const stops: [string, string][] = [
    ["0%", "#8b5cf6"],
    ["100%", "#ef4444"],
  ];
  for (const [offset, color] of stops) {
    const stop = document.createElementNS(SVG_NS, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    gradient.appendChild(stop);
  }

  // Keeps only the lower half of the connector circle, as in the SVG version.
  const clip = document.createElementNS(SVG_NS, "clipPath");
  clip.id = "flow-lower-half";
  clip.setAttribute("clipPathUnits", "objectBoundingBox");
  const rect = document.createElementNS(SVG_NS, "rect");
  rect.setAttribute("x", "0");
  rect.setAttribute("y", "0.5");
  rect.setAttribute("width", "1");
  rect.setAttribute("height", "0.5");
  clip.appendChild(rect);

  defs.append(gradient, clip);
  svg.prepend(defs);
}

export default function JointDiagram() {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<dia.Graph | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;
    const container = document.createElement("div");
    parent.appendChild(container);

    const graph = new dia.Graph();
    graphRef.current = graph;
    graph.addCells(
      CARDS.map(
        (card) =>
          new CardElement({
            id: card.id,
            position: { x: card.x, y: card.y },
            size: { width: CARD_WIDTH, height: card.height },
            card,
          }),
      ),
    );
    graph.addCells(
      EDGES.map(({ from, to }) => {
        const link = createLink();
        applyEnds(link, from, to);
        return link;
      }),
    );

    const paper = new dia.Paper({
      el: container,
      model: graph,
      width: window.innerWidth,
      height: window.innerHeight,
      gridSize: 28,
      drawGrid: {
        name: "dot",
        args: { color: "rgba(255,255,255,0.09)", thickness: 1 },
      },
      background: { color: "transparent" },
      defaultLink: () => createLink(),
      interactive: { linkMove: false, labelMove: false },
      validateMagnet: (_view, magnet) => magnet.getAttribute("magnet") === "true",
      validateConnection: (sourceView, _sourceMagnet, targetView) =>
        sourceView !== targetView,
      linkPinning: true,
      // Drops on blank canvas leave an unattached link, which JointJS removes when this returns false.
      allowLink: (linkView) => Boolean(linkView.model.target().id),
    });
    addSvgDefs(paper.svg);

    // Mounts the shared React card markup into each element's foreignObject.
    const roots = new Map<string, { host: HTMLDivElement; root: Root }>();
    const handleResize = (id: string, height: number) => {
      const cell = graph.getCell(id);
      if (cell?.isElement()) cell.resize(CARD_WIDTH, height);
    };
    const mountCards = () => {
      graph.getElements().forEach((element) => {
        const view = paper.findViewByModel(element);
        const content = view?.el.querySelector('[joint-selector="content"]');
        if (!content) return;
        const id = String(element.id);
        const mounted = roots.get(id);
        if (mounted?.host.parentNode === content) return;
        mounted?.root.unmount();

        const host = document.createElement("div");
        content.appendChild(host);
        const root = createRoot(host);
        root.render(
          <FlowCardContent
            card={element.get("card") as FlowCardData}
            onResize={handleResize}
          />,
        );
        roots.set(id, { host, root });
      });
    };
    paper.on("render:done", mountCards);
    mountCards();

    const highlightLink = (id: string | null) => {
      graph.getLinks().forEach((link) => {
        const selected = link.id === id;
        link.attr({
          line: {
            stroke: selected ? SELECTED_LINE_COLOR : LINE_COLOR,
            strokeWidth: selected ? 2.5 : 1.5,
          },
        });
      });
    };
    const closeMenu = () => {
      highlightLink(null);
      setMenu(null);
    };

    paper.on("link:pointerclick", (linkView, evt) => {
      const id = String(linkView.model.id);
      highlightLink(id);
      setMenu({ x: evt.clientX ?? 0, y: evt.clientY ?? 0, id });
    });
    paper.on("blank:pointerclick", closeMenu);

    // Dropping a link from a connector onto a card creates the edge.
    paper.on("link:connect", (linkView) => {
      const link = linkView.model;
      const sourceId = String(link.source().id);
      const targetId = String(link.target().id);
      applyEnds(link, sourceId, targetId);
      const duplicate = graph
        .getLinks()
        .some(
          (other) =>
            other !== link &&
            other.source().id === sourceId &&
            other.target().id === targetId,
        );
      if (duplicate) link.remove();
    });

    // Pan on blank-canvas drag and zoom with the wheel.
    let pan: { x: number; y: number; tx: number; ty: number } | null = null;
    paper.on("blank:pointerdown", (evt) => {
      const { tx = 0, ty = 0 } = paper.translate();
      pan = { x: evt.clientX ?? 0, y: evt.clientY ?? 0, tx, ty };
    });
    paper.on("blank:pointermove", (evt) => {
      if (!pan) return;
      paper.translate(
        pan.tx + (evt.clientX ?? 0) - pan.x,
        pan.ty + (evt.clientY ?? 0) - pan.y,
      );
    });
    paper.on("blank:pointerup", () => {
      pan = null;
    });
    paper.on("blank:mousewheel", (evt, _x, _y, delta) => {
      evt.preventDefault();
      const { sx } = paper.scale();
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, sx * (delta > 0 ? 1.1 : 0.9)));
      paper.scale(next, next);
    });

    // Fits the whole canvas in the window and centers it, like the SVG viewBox in FlowDiagram.
    const fit = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const scale = Math.min(width / CANVAS.width, height / CANVAS.height);
      paper.setDimensions(width, height);
      paper.scale(scale, scale);
      paper.translate(
        (width - CANVAS.width * scale) / 2,
        (height - CANVAS.height * scale) / 2,
      );
    };
    fit();
    window.addEventListener("resize", fit);

    return () => {
      window.removeEventListener("resize", fit);
      roots.forEach(({ root }) => setTimeout(() => root.unmount(), 0));
      roots.clear();
      paper.remove();
      graphRef.current = null;
    };
  }, []);

  const removeLink = (id: string) => {
    graphRef.current?.getCell(id)?.remove();
    setMenu(null);
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-[radial-gradient(90%_90%_at_50%_0%,#1b1030_0%,#06060a_100%)]">
      <div ref={containerRef} />
      {menu && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            className="fixed inset-0 z-10 h-full w-full cursor-default bg-transparent"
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
              onClick={() => removeLink(menu.id)}
            >
              Delete Edge
            </button>
          </div>
        </>
      )}
    </div>
  );
}
