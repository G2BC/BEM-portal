import type { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import type { FocusEvent, KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from "react";

type Tooltip = ReturnType<typeof useChartTooltip>;

/**
 * Event props for a filter mark: tooltip on hover and keyboard focus, toggle on click,
 * Enter or Space; a touch tap toggles and shows the tooltip above the mark.
 *
 * `svgMark` is for SVG elements with role="button", which need Enter and Space handled
 * here. A native <button> already turns them into a click, so it must not handle them twice.
 */
export function markProps(
  tooltip: Tooltip,
  content: () => ReactNode,
  activate: () => void,
  svgMark = false
) {
  return {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType !== "touch") tooltip.showAtPointer(event, content());
    },
    onPointerMove: (event: PointerEvent) => {
      if (event.pointerType !== "touch") tooltip.showAtPointer(event, content());
    },
    onPointerLeave: tooltip.hide,
    onPointerUp: (event: PointerEvent) => {
      if (event.pointerType === "touch") tooltip.showAtElement(event.currentTarget, content());
    },
    onClick: (event: MouseEvent) => {
      activate();
      // detail 0: a click synthesised from the keyboard on a native button.
      if (event.detail === 0) tooltip.showAtElement(event.currentTarget, content());
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Escape") tooltip.hide();
      if (!svgMark || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      activate();
      tooltip.showAtElement(event.currentTarget, content());
    },
    onFocus: (event: FocusEvent) => {
      if (event.currentTarget.matches(":focus-visible")) {
        tooltip.showAtElement(event.currentTarget, content());
      }
    },
    onBlur: tooltip.hide,
  };
}
