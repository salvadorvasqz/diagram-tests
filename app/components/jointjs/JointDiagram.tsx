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
import { EdgeMenu } from "../flow/EdgeMenu";
import { CANVAS, CARDS, EDGES, GRID_SIZE, THEME, ZOOM_LIMITS } from "../flow/diagramData";
import { verticalLinkPath } from "../flow/geometry";

const SVG_NS = "http://www.w3.org/2000/svg";

type Menu = { x: number; y: number; id: string };

function glow(color: string, blur: number) {
  return { name: "dropShadow" as const, args: { dx: 0, dy: 0, blur, color } };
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
        fill: THEME.cardBackground,
        stroke: "url(#flow-border)",
        strokeWidth: 1.5,
        filter: glow(THEME.cardGlow, 6),
      },
      content: { width: "calc(w)", height: "calc(h)", overflow: "visible" },
      ring: {
        ref: "body",
        refCx: "50%",
        refCy: "100%",
        r: NODE_RADIUS,
        fill: "none",
        stroke: THEME.line,
        strokeWidth: 2,
        "clip-path": "url(#flow-lower-half)",
        filter: glow(THEME.lineGlow, 2),
      },
      dot: {
        ref: "body",
        refCx: "50%",
        refCy: "100%",
        r: 6,
        fill: THEME.line,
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
    connector: (source: dia.Point, target: dia.Point) => verticalLinkPath(source, target),
    attrs: {
      line: {
        stroke: THEME.line,
        strokeWidth: 1.5,
        filter: "url(#flow-line-glow)",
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
    ["0%", THEME.cardBorderFrom],
    ["100%", THEME.cardBorderTo],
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

  // Uses the whole canvas as filter region, so thin horizontal links are not clipped.
  const lineGlow = document.createElementNS(SVG_NS, "filter");
  lineGlow.id = "flow-line-glow";
  lineGlow.setAttribute("filterUnits", "userSpaceOnUse");
  lineGlow.setAttribute("x", "0");
  lineGlow.setAttribute("y", "0");
  lineGlow.setAttribute("width", String(CANVAS.width));
  lineGlow.setAttribute("height", String(CANVAS.height));
  const shadow = document.createElementNS(SVG_NS, "feDropShadow");
  shadow.setAttribute("dx", "0");
  shadow.setAttribute("dy", "0");
  shadow.setAttribute("stdDeviation", "2");
  shadow.setAttribute("flood-color", THEME.lineGlow);
  lineGlow.appendChild(shadow);

  defs.append(gradient, clip, lineGlow);
  svg.prepend(defs);
}

function highlightLinks(graph: dia.Graph, selectedId: string | null) {
  graph.getLinks().forEach((link) => {
    const selected = link.id === selectedId;
    link.attr({
      line: {
        stroke: selected ? THEME.lineSelected : THEME.line,
        strokeWidth: selected ? 2.5 : 1.5,
      },
    });
  });
}

export default function JointDiagram() {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<dia.Graph | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);

  useEffect(() => {
    if (graphRef.current) highlightLinks(graphRef.current, menu?.id ?? null);
  }, [menu]);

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
            size: { width: card.width, height: card.height },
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
      width: CANVAS.width,
      height: CANVAS.height,
      gridSize: GRID_SIZE,
      drawGrid: {
        name: "dot",
        args: { color: THEME.dot, thickness: 1 },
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
      if (cell?.isElement()) cell.resize(cell.size().width, height);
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

    paper.on("link:pointerclick", (linkView, evt) => {
      setMenu({ x: evt.clientX ?? 0, y: evt.clientY ?? 0, id: String(linkView.model.id) });
    });
    paper.on("blank:pointerclick", () => setMenu(null));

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
      const next = Math.min(ZOOM_LIMITS.max, Math.max(ZOOM_LIMITS.min, sx * (delta > 0 ? 1.1 : 0.9)));
      paper.scale(next, next);
    });

    // Fits the whole canvas in the window and centers it, like the SVG viewBox in FlowDiagram.
    const fit = () => {
      const rect = parent.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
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
      container.remove();
      graphRef.current = null;
    };
  }, []);

  const removeLink = (id: string) => {
    graphRef.current?.getCell(id)?.remove();
    setMenu(null);
  };

  return (
    <div className={`h-full w-full overflow-hidden ${THEME.backgroundClassName}`}>
      <div ref={containerRef} className="h-full w-full" />
      {menu && (
        <EdgeMenu
          x={menu.x}
          y={menu.y}
          onDelete={() => removeLink(menu.id)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}
