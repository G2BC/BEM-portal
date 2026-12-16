import type { TooltipState } from "./use-chart-tooltip";

export function ChartTooltip({ tip }: { tip: TooltipState | null }) {
  if (!tip) return null;
  const flip = typeof window !== "undefined" && tip.x > window.innerWidth - 340;
  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-50 max-w-80 rounded-md border border-white/20 bg-black/90 px-3 py-2 text-xs leading-relaxed text-white/90 shadow-lg"
      style={{
        left: flip ? undefined : tip.x + 14,
        right: flip ? window.innerWidth - tip.x + 14 : undefined,
        top: Math.max(8, tip.y - 12),
      }}
    >
      {tip.content}
    </div>
  );
}
