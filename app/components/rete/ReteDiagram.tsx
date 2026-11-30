"use client";

import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import * as d3 from "d3";
import { ClassicPreset, GetSchemes, NodeEditor } from "rete";
import { AreaPlugin } from "rete-area-plugin";
import { ConnectionPlugin, Presets as ConnectionPresets } from "rete-connection-plugin";
import { Presets, ReactArea2D, ReactPlugin, RenderEmit } from "rete-react-plugin";
import {
  FlowCardContent,
  type FlowCardData,
  HANDLE_CENTER_X,
  NODE_RADIUS,
} from "../flow/FlowCard";
import { CANVAS, CARDS, EDGES } from "../flow/FlowDiagram";

class CardNode extends ClassicPreset.Node {
  readonly card: FlowCardData;

  constructor(card: FlowCardData, socket: ClassicPreset.Socket) {
    super(card.title);
    this.card = card;
    this.addInput("in", new ClassicPreset.Input(socket, undefined, true));
    this.addOutput("out", new ClassicPreset.Output(socket, undefined, true));
  }
}

class CardConnection extends ClassicPreset.Connection<CardNode, CardNode> {
  highlighted = false;
  isPseudo?: boolean;
}

type Schemes = GetSchemes<CardNode, CardConnection>;
type AreaExtra = ReactArea2D<Schemes>;
type Point = [number, number];
type Menu = { x: number; y: number; connection: CardConnection };
type SocketRefProps = Parameters<typeof Presets.classic.RefSocket<Schemes>>[0] & {
  children?: ReactNode;
  style?: CSSProperties;
};

// The classic RefSocket spreads extra props onto its measured element at runtime,
// but its TypeScript props do not declare children or style.
const SocketRef = Presets.classic.RefSocket as unknown as (props: SocketRefProps) => ReactNode;

const linkPath = d3.linkVertical<{ source: Point; target: Point }, Point>();

const CONNECTOR_SIZE = NODE_RADIUS * 2;

const DOTS_STYLE: CSSProperties = {
  backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)",
  backgroundSize: "28px 28px",
};

type AreaInstance = AreaPlugin<Schemes, AreaExtra>;

function createCardNodeView(area: AreaInstance, socket: ClassicPreset.Socket) {
  return function CardNodeView({ data, emit }: Readonly<{ data: CardNode; emit: RenderEmit<Schemes> }>) {
    const { card } = data;
    const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);

    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
      // Keeps the area from panning and lets the connector keep its own pointer handling.
      event.stopPropagation();
      if (event.button !== 0) return;
      if ((event.target as HTMLElement).closest("[data-connect]")) return;

      const view = area.nodeViews.get(data.id);
      if (!view) return;
      dragRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        originX: view.position.x,
        originY: view.position.y,
      };

      const onMove = (moveEvent: PointerEvent) => {
        const start = dragRef.current;
        if (!start) return;
        const zoom = area.area.transform.k;
        void area.translate(data.id, {
          x: start.originX + (moveEvent.clientX - start.startX) / zoom,
          y: start.originY + (moveEvent.clientY - start.startY) / zoom,
        });
      };
      const onUp = () => {
        dragRef.current = null;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    };

    return (
      <div
        className="relative cursor-move"
        style={{
          width: card.width,
          padding: 1.5,
          borderRadius: 4,
          background: "linear-gradient(90deg, #8b5cf6, #ef4444)",
          boxShadow: "0 0 12px 2px rgba(190, 24, 93, 0.45)",
        }}
        onPointerDown={onPointerDown}
      >
        <div className="relative" style={{ background: "#1c1b20", borderRadius: 2.5 }}>
          <FlowCardContent card={card} />
        </div>
        <SocketRef
          name="input"
          emit={emit}
          side="input"
          nodeId={data.id}
          socketKey="in"
          payload={socket}
          style={{
            position: "absolute",
            left: HANDLE_CENTER_X - 12,
            top: -12,
            width: 24,
            height: 24,
            background: "transparent",
          }}
        />
        <SocketRef
          name="output"
          emit={emit}
          side="output"
          nodeId={data.id}
          socketKey="out"
          payload={socket}
          data-connect
          style={{
            position: "absolute",
            left: card.width / 2 - NODE_RADIUS,
            bottom: -NODE_RADIUS,
            width: CONNECTOR_SIZE,
            height: CONNECTOR_SIZE,
            cursor: "crosshair",
          }}
        >
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
            style={{
              border: "2px solid #00d5c5",
              boxShadow: "0 0 10px rgba(0, 213, 197, 0.55)",
              clipPath: "inset(50% 0 0 0)",
            }}
          >
            <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00d5c5]" />
          </div>
        </SocketRef>
      </div>
    );
  };
}

function HiddenSocket() {
  return null;
}

function createConnectionView(onOpen: (connection: CardConnection, x: number, y: number) => void) {
  return function CardConnectionView({ data }: Readonly<{ data: CardConnection }>) {
    const { start, end } = Presets.classic.useConnection();
    if (!start || !end) return null;

    const d = linkPath({
      source: [start.x, start.y],
      target: [end.x, end.y],
    }) ?? "";

    // Rete's default Connection wrapper provides the SVG; this custom view replaces it, so it must render its own.
    const svgStyle: CSSProperties = {
      position: "absolute",
      overflow: "visible",
      pointerEvents: "none",
      width: 9999,
      height: 9999,
    };

    if (data.isPseudo) {
      return (
        <svg style={svgStyle}>
          <path
            d={d}
            fill="none"
            stroke="#00d5c5"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            pointerEvents="none"
          />
        </svg>
      );
    }

    return (
      <svg style={svgStyle}>
        <path
          d={d}
          fill="none"
          stroke="transparent"
          strokeWidth={14}
          pointerEvents="stroke"
          cursor="pointer"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => onOpen(data, event.clientX, event.clientY)}
        />
        <path
          d={d}
          fill="none"
          stroke={data.highlighted ? "#b8fff7" : "#00d5c5"}
          strokeWidth={data.highlighted ? 2.5 : 1.5}
          pointerEvents="none"
          style={{ filter: "drop-shadow(0 0 2px rgba(0, 213, 197, 0.55))" }}
        />
      </svg>
    );
  };
}

export default function ReteDiagram() {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<NodeEditor<Schemes> | null>(null);
  const setHighlightRef = useRef<((connection: CardConnection, value: boolean) => void) | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Rete and React mount into a host element owned by this effect run, so
    // StrictMode's double invocation never reuses a disposed editor.
    const host = document.createElement("div");
    host.style.width = "100%";
    host.style.height = "100%";
    container.appendChild(host);

    const socket = new ClassicPreset.Socket("flow");
    const editor = new NodeEditor<Schemes>();
    editorRef.current = editor;
    const area: AreaInstance = new AreaPlugin<Schemes, AreaExtra>(host);
    const connection = new ConnectionPlugin<Schemes, AreaExtra>();
    const render = new ReactPlugin<Schemes, AreaExtra>({ createRoot });

    const setHighlight = (target: CardConnection, value: boolean) => {
      target.highlighted = value;
      void area.update("connection", target.id);
    };
    setHighlightRef.current = setHighlight;

    const openMenu = (target: CardConnection, x: number, y: number) => {
      setHighlight(target, true);
      setMenu({ x, y, connection: target });
    };

    editor.use(area);
    area.use(connection);
    area.use(render);

    connection.addPreset(ConnectionPresets.classic.setup());
    render.addPreset(
      Presets.classic.setup({
        customize: {
          node: () => createCardNodeView(area, socket),
          connection: () => createConnectionView(openMenu),
          // Hides Rete's default socket dot; the card's own SocketRef elements are the visible connectors.
          socket: () => HiddenSocket,
        },
      }),
    );

    // Rejects self links and duplicates between the same two cards.
    editor.addPipe((context) => {
      if (context.type === "connectioncreate") {
        const { source, target } = context.data;
        if (source === target) return;
        const exists = editor
          .getConnections()
          .some((conn) => conn.source === source && conn.target === target);
        if (exists) return;
      }
      return context;
    });

    const byCardId = new Map<string, CardNode>();
    const fit = () => {
      const { width, height } = host.getBoundingClientRect();
      const k = Math.min(width / CANVAS.width, height / CANVAS.height);
      void area.area.zoom(k, 0, 0);
      void area.area.translate(
        (width - CANVAS.width * k) / 2 - area.area.transform.x,
        (height - CANVAS.height * k) / 2 - area.area.transform.y,
      );
    };

    const setup = async () => {
      for (const card of CARDS) {
        const node = new CardNode(card, socket);
        byCardId.set(card.id, node);
        await editor.addNode(node);
        await area.translate(node.id, { x: card.x, y: card.y });
      }
      for (const { from, to } of EDGES) {
        const source = byCardId.get(from);
        const target = byCardId.get(to);
        if (!source || !target) continue;
        await editor.addConnection(new CardConnection(source, "out", target, "in"));
      }
      fit();
    };
    void setup();

    return () => {
      // Deferred so React does not unmount roots while it is still rendering.
      setTimeout(() => {
        area.destroy();
        host.remove();
      }, 0);
    };
  }, []);

  const closeMenu = () => {
    if (menu) setHighlightRef.current?.(menu.connection, false);
    setMenu(null);
  };

  const deleteEdge = (connection: CardConnection) => {
    setMenu(null);
    void editorRef.current?.removeConnection(connection.id);
  };

  return (
    <div ref={containerRef} className="h-screen w-screen overflow-hidden" style={DOTS_STYLE}>
      {menu && (
        <>
          <button
            type="button"
            aria-label="Close edge menu"
            className="fixed inset-0 z-10 cursor-default border-0 bg-transparent p-0"
            onClick={closeMenu}
            onKeyDown={(event) => {
              if (event.key === "Escape") closeMenu();
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              closeMenu();
            }}
          />
          <div
            className="fixed z-20 min-w-40 rounded-md border border-zinc-700 bg-zinc-900 py-1 text-sm text-zinc-100 shadow-lg"
            style={{ left: menu.x, top: menu.y }}
          >
            <button
              type="button"
              className="block w-full cursor-pointer px-3 py-1.5 text-left hover:bg-zinc-800"
              onClick={() => deleteEdge(menu.connection)}
            >
              Delete Edge
            </button>
          </div>
        </>
      )}
    </div>
  );
}
