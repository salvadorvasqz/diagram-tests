"use client";

import "@xyflow/react/dist/style.css";

import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useMemo,
  useState,
} from "react";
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
  FlowCardHtml,
  type FlowCardData,
  HANDLE_CENTER_X,
  NODE_RADIUS,
} from "../flow/FlowCard";
import { CARDS, EDGES, GRID_SIZE, THEME, ZOOM_LIMITS, edgeKey } from "../flow/diagramData";
import { EdgeMenu } from "../flow/EdgeMenu";
import { verticalLinkPath } from "../flow/geometry";

type FlowCardNode = Node<{ card: FlowCardData }, "flowCard">;
type FlowEdgeData = { highlighted: boolean };
type FlowEdge = Edge<FlowEdgeData, "flowEdge">;
type Menu = { x: number; y: number; id: string };

function FlowCardNodeView({ data }: NodeProps<FlowCardNode>) {
  const { card } = data;
  const connectorSize = NODE_RADIUS * 2;

  return (
    <FlowCardHtml card={card}>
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
          border: `2px solid ${THEME.line}`,
          borderRadius: "50%",
          boxShadow: `0 0 10px ${THEME.lineGlow}`,
          clipPath: "inset(50% 0 0 0)",
        }}
      >
        <span className="pointer-events-none absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00d5c5]" />
      </Handle>
    </FlowCardHtml>
  );
}

function FlowEdgeView({ sourceX, sourceY, targetX, targetY, data }: EdgeProps<FlowEdge>) {
  const path = verticalLinkPath({ x: sourceX, y: sourceY }, { x: targetX, y: targetY });
  const highlighted = data?.highlighted ?? false;

  return (
    <g>
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={14}
        pointerEvents="stroke"
        cursor="pointer"
      />
      <path
        d={path}
        fill="none"
        stroke={highlighted ? THEME.lineSelected : THEME.line}
        strokeWidth={highlighted ? 2.5 : 1.5}
        pointerEvents="none"
        style={{
          filter: `drop-shadow(0 0 2px ${THEME.lineGlow})`,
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
  id: edgeKey(from, to),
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
    const id = edgeKey(source, target);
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
    <div className="h-full w-full">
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
        minZoom={ZOOM_LIMITS.min}
        maxZoom={ZOOM_LIMITS.max}
        panOnScroll={false}
        deleteKeyCode={null}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={GRID_SIZE}
          size={1}
          color={THEME.dot}
        />
      </ReactFlow>
      {menu && (
        <EdgeMenu
          x={menu.x}
          y={menu.y}
          onDelete={() => removeEdge(menu.id)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}
