"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const DIAGRAMS = [
  { href: "/", label: "D3" },
  { href: "/react-flow", label: "React Flow" },
  { href: "/jointjs", label: "JointJS" },
  { href: "/rete", label: "Rete.js" },
  { href: "/canvas", label: "Canvas" },
];

export function DiagramNav() {
  const pathname = usePathname();

  return (
    <nav className="flex h-12 shrink-0 items-center gap-2 border-b border-white/10 bg-zinc-950 px-4">
      {DIAGRAMS.map((diagram) => {
        const isActive = pathname === diagram.href;

        return (
          <Link
            key={diagram.href}
            href={diagram.href}
            aria-current={isActive ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
              isActive
                ? "bg-violet-600/30 text-white"
                : "text-zinc-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            {diagram.label}
          </Link>
        );
      })}
    </nav>
  );
}
