type EdgeMenuProps = {
  x: number;
  y: number;
  onDelete: () => void;
  onClose: () => void;
};

// Context popup opened by clicking an edge. The backdrop closes it on any outside click.
export function EdgeMenu({ x, y, onDelete, onClose }: Readonly<EdgeMenuProps>) {
  return (
    <>
      <button
        type="button"
        aria-label="Close edge menu"
        className="fixed inset-0 z-10 cursor-default border-0 bg-transparent p-0"
        onClick={onClose}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          onClose();
        }}
      />
      <div
        className="fixed z-20 min-w-40 rounded-md border border-zinc-700 bg-zinc-900 py-1 text-sm text-zinc-100 shadow-lg"
        style={{ left: x, top: y }}
      >
        <button
          type="button"
          className="block w-full cursor-pointer px-3 py-1.5 text-left hover:bg-zinc-800"
          onClick={onDelete}
        >
          Delete Edge
        </button>
      </div>
    </>
  );
}
