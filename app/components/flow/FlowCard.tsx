import { type HTMLAttributes, type ReactNode, useEffect, useRef } from "react";
import { THEME } from "./diagramData";

export type FlowCardItem = {
  label: string;
  detail: string;
};

export type FlowCardData = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tag: string;
  title: string;
  description: string;
  items: FlowCardItem[];
  sources?: number;
};

// Center of the ✓ handle: left-2 (8px) + half of its 24px width.
export const HANDLE_CENTER_X = 20;
// Radius of the connector node drawn at the bottom-center of each card.
export const NODE_RADIUS = 12;

type FlowCardProps = {
  card: FlowCardData;
  // Called with the content's rendered height so the card can grow to fit it.
  onResize?: (id: string, height: number) => void;
};

// Card markup shared by every renderer. Works in any container.
export function FlowCardContent({ card, onResize }: Readonly<FlowCardProps>) {
  const { id, tag, title, description, items, sources } = card;
  const articleRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = articleRef.current;
    if (!el || !onResize) return;
    const observer = new ResizeObserver(() => onResize(id, el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, [id, onResize]);

  return (
    <article
      ref={articleRef}
      className="provocation-node relative box-border flex h-auto w-full flex-col gap-2 p-6 pb-0 font-sans text-zinc-200"
    >
      <div className="provocation-node-body flex w-full flex-wrap items-center gap-x-2 gap-y-2 px-2.5">
        <span
          className="provocation-node-handle absolute -top-3 left-2 flex h-6 w-6 items-center justify-center rounded-md text-[12px] font-bold text-white"
          style={{
            background: "linear-gradient(135deg, #8b5cf6, #6d28d9)",
            boxShadow: "0 0 10px rgba(139, 92, 246, 0.6)",
          }}
        >
          ✓
        </span>
        <div className="flex w-full flex-col gap-2.75">
          <span className="provocation-node-label text-[9px] uppercase tracking-[0.2em] text-zinc-400">
            {tag}
          </span>
          <h1 className="whitespace-pre-line font-serif text-[28px] leading-tight text-rose-100">
            {title}
          </h1>
          <p className="text-[14px] leading-snug text-zinc-100">{description}</p>
        </div>
        {items.map((item) => (
          <div key={item.label} className="provocation-node-item w-full">
            <span className="provocation-node-item-title block text-[13px] text-zinc-100">
              {item.label}
            </span>
            <span className="provocation-node-item-meta block text-[11px] text-zinc-500">
              {item.detail}
            </span>
          </div>
        ))}
      </div>
      {sources !== undefined && (
        <span className="flex h-7.75 items-center gap-2 border-t border-white/15 px-5 text-[11px] text-zinc-400">
          <span>›</span>
          <span>{sources} sources</span>
        </span>
      )}
    </article>
  );
}

// HTML card with a left-to-right gradient border, for renderers that place cards as DOM nodes.
// `children` are rendered alongside the content so renderers can attach their own handles.
export function FlowCardHtml({
  card,
  className,
  style,
  children,
  ...rest
}: Readonly<
  Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    card: FlowCardData;
    children?: ReactNode;
  }
>) {
  return (
    <div
      {...rest}
      className={`relative ${className ?? ""}`}
      style={{
        width: card.width,
        padding: 1.5,
        borderRadius: 4,
        background: `linear-gradient(90deg, ${THEME.cardBorderFrom}, ${THEME.cardBorderTo})`,
        boxShadow: `0 0 12px 2px ${THEME.cardGlow}`,
        ...style,
      }}
    >
      <div
        className="relative"
        style={{ background: THEME.cardBackground, borderRadius: 2.5 }}
      >
        <FlowCardContent card={card} />
      </div>
      {children}
    </div>
  );
}

// Must be rendered inside an SVG that defines `flow-border`, `flow-glow`,
// `flow-line-glow` and `node-clip`.
export function FlowCard({ card, onResize }: Readonly<FlowCardProps>) {
  const { id, x, y, width, height } = card;

  return (
    <g data-card-id={id} transform={`translate(${x},${y})`} className="cursor-move">
      <rect
        width={width}
        height={height}
        rx={4}
        fill={THEME.cardBackground}
        stroke="url(#flow-border)"
        strokeWidth={1.5}
        filter="url(#flow-glow)"
      />
      <foreignObject width={width} height={height} style={{ overflow: "visible" }}>
        <FlowCardContent card={card} onResize={onResize} />
      </foreignObject>
      <g
        data-connect-id={id}
        className="cursor-crosshair"
        transform={`translate(${width / 2},${height})`}
        clipPath="url(#node-clip)"
      >
        <circle
          r={NODE_RADIUS}
          fill="transparent"
          stroke={THEME.line}
          strokeWidth={2}
          filter="url(#flow-line-glow)"
        />
        <circle r={6} fill={THEME.line} />
      </g>
    </g>
  );
}
