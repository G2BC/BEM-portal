import { useCallback, useState, type ReactNode } from "react";

export interface TooltipState {
  x: number;
  y: number;
  content: ReactNode;
}

/**
 * Lightweight tooltip for SVG marks, styled as the portal's HoverPopover content.
 * Positioned from the pointer, or from the element's box when focused by keyboard.
 */
export function useChartTooltip() {
  const [tip, setTip] = useState<TooltipState | null>(null);

  const showAtPointer = useCallback((event: React.PointerEvent, content: ReactNode) => {
    setTip({ x: event.clientX, y: event.clientY, content });
  }, []);

  const showAtElement = useCallback((element: Element, content: ReactNode) => {
    const box = element.getBoundingClientRect();
    setTip({ x: box.left + box.width / 2, y: box.top, content });
  }, []);

  const hide = useCallback(() => setTip(null), []);

  return { tip, showAtPointer, showAtElement, hide };
}
