"use client";

import "@xyflow/react/dist/style.css";

import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useMemo,
  useState,
} from "react";
import * as d3 from "d3";
import {
  Background,
  BackgroundVariant,
  type Connection,
  type Edge,
  type EdgeProps,
  type EdgeTypes,
  Handle,
  type Node,
  type NodeProps,
  type NodeTypes,
  Position,
  ReactFlow,
  useNodesState,
} from "@xyflow/react";
import {
  FlowCardContent,
  type FlowCardData,
  HANDLE_CENTER_X,
  NODE_RADIUS,
} from "../flow/FlowCard";
import { CARDS, EDGES } from "../flow/FlowDiagram";

type FlowCardNode = Node<{ card: FlowCardData }, "flowCard">;
type FlowEdgeData = { highlighted: boolean };
type FlowEdge = Edge<FlowEdgeData, "flowEdge">;
type Menu = { x: number; y: number; id: string };
type Point = [number, number];

const linkPath = d3.linkVertical<{ source: Point; target: Point }, Point>();

function FlowCardNodeView({ data }: NodeProps<FlowCardNode>) {
  const { card } = data;
  const connectorSize = NODE_RADIUS * 2;

  return (
    <div
      className="relative"
      style={{
        width: card.width,
        padding: 1.5,
        borderRadius: 4,
        background: "linear-gradient(90deg, #8b5cf6, #ef4444)",
        boxShadow: "0 0 12px 2px rgba(190, 24, 93, 0.45)",
      }}
    >
      <div className="relative" style={{ background: "#1c1b20", borderRadius: 2.5 }}>
        <FlowCardContent card={card} />
      </div>
      <Handle
        type="target"
        position={Position.Top}
        id="in"
        style={{
          left: HANDLE_CENTER_X,
          top: 0,
          width: 24,
          height: 24,
          opacity: 0,
        }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="out"
        style={{
          left: card.width / 2,
          width: connectorSize,
          height: connectorSize,
          background: "transparent",
          border: "2px solid #00d5c5",
          borderRadius: "50%",
          boxShadow: "0 0 10px rgba(0, 213, 197, 0.55)",
          clipPath: "inset(50% 0 0 0)",
        }}
      >
        <span className="pointer-events-none absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00d5c5]" />
      </Handle>
    </div>
  );
}

function FlowEdgeView({ sourceX, sourceY, targetX, targetY, data }: EdgeProps<FlowEdge>) {
  const path = linkPath({
    source: [sourceX, sourceY],
    target: [targetX, targetY],
  });
  const highlighted = data?.highlighted ?? false;

  return (
    <g>
      <path
        d={path ?? ""}
        fill="none"
        stroke="transparent"
        strokeWidth={14}
        pointerEvents="stroke"
        cursor="pointer"
      />
      <path
        d={path ?? ""}
        fill="none"
        stroke={highlighted ? "#b8fff7" : "#00d5c5"}
        strokeWidth={highlighted ? 2.5 : 1.5}
        pointerEvents="none"
        style={{
          filter: "drop-shadow(0 0 2px rgba(0, 213, 197, 0.55))",
        }}
      />
    </g>
  );
}

const nodeTypes: NodeTypes = { flowCard: FlowCardNodeView };
const edgeTypes: EdgeTypes = { flowEdge: FlowEdgeView };

const INITIAL_NODES: FlowCardNode[] = CARDS.map((card) => ({
  id: card.id,
  type: "flowCard",
  position: { x: card.x, y: card.y },
  width: card.width,
  data: { card },
}));

const INITIAL_EDGES: FlowEdge[] = EDGES.map(({ from, to }) => ({
  id: `${from}->${to}`,
  source: from,
  target: to,
  type: "flowEdge",
  data: { highlighted: false },
}));

export default function ReactFlowDiagram() {
  const [nodes, , onNodesChange] = useNodesState<FlowCardNode>(INITIAL_NODES);
  const [edges, setEdges] = useState<FlowEdge[]>(INITIAL_EDGES);
  const [menu, setMenu] = useState<Menu | null>(null);

  // Highlight is derived from the open menu so it clears when the menu closes.
  const displayEdges = useMemo(
    () =>
      edges.map((edge) => ({
        ...edge,
        data: { highlighted: edge.id === menu?.id },
      })),
    [edges, menu],
  );

  const onConnect = useCallback((connection: Connection) => {
    const { source, target } = connection;
    if (!source || !target || source === target) return;
    const id = `${source}->${target}`;
    setEdges((prev) =>
      prev.some((edge) => edge.id === id)
        ? prev
        : [...prev, { id, source, target, type: "flowEdge", data: { highlighted: false } }],
    );
  }, []);

  const onEdgeClick = useCallback(
    (event: ReactMouseEvent, edge: Edge) => {
      setMenu({ x: event.clientX, y: event.clientY, id: edge.id });
    },
    [],
  );

  const removeEdge = (id: string) => {
    setEdges((prev) => prev.filter((edge) => edge.id !== id));
    setMenu(null);
  };

  return (
    <div className="h-screen w-screen">
      <ReactFlow
        nodes={nodes}
        edges={displayEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onConnect={onConnect}
        onEdgeClick={onEdgeClick}
        onPaneClick={() => setMenu(null)}
        connectionRadius={40}
        connectionLineStyle={{
          stroke: "#00d5c5",
          strokeWidth: 1.5,
          strokeDasharray: "4 4",
        }}
        fitView
        fitViewOptions={{ padding: 0.05 }}
        minZoom={0.5}
        maxZoom={2}
        panOnScroll={false}
        deleteKeyCode={null}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={28}
          size={1}
          color="rgba(255,255,255,0.09)"
        />
      </ReactFlow>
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
              onClick={() => removeEdge(menu.id)}
            >
              Delete Edge
            </button>
          </div>
        </>
      )}
    </div>
  );
}
