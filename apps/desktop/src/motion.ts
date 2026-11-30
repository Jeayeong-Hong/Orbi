import { useLayoutEffect, useRef } from "react";

const preferenceQuery = "(prefers-reduced-motion: reduce)";

export function allowsMotion() {
  return !window.matchMedia(preferenceQuery).matches;
}

const easing = "cubic-bezier(0.2, 0.75, 0.25, 1)";

function animate(element: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
  const animation = element.animate(frames, options);
  const preference = window.matchMedia(preferenceQuery);
  const stop = () => {
    if (preference.matches) animation.cancel();
  };
  const cleanUp = () => preference.removeEventListener("change", stop);
  preference.addEventListener("change", stop);
  void animation.finished.then(cleanUp, cleanUp);
  return animation;
}

export function collapseRow(row: HTMLElement) {
  const start = getComputedStyle(row);
  return animate(row, [
    {
      height: `${row.offsetHeight}px`,
      paddingTop: start.paddingTop,
      paddingBottom: start.paddingBottom,
      borderBottomWidth: start.borderBottomWidth,
      opacity: 1,
    },
    { height: "0px", paddingTop: "0px", paddingBottom: "0px", borderBottomWidth: "0px", opacity: 0 },
  ], { duration: 170, easing, fill: "both" });
}

function measure(container: HTMLElement | null) {
  return Array.from(container?.children ?? []).flatMap((node) => {
    if (!(node instanceof HTMLElement)) return [];
    const id = node.dataset.motionPosition;
    return id ? [{ node, id, x: node.offsetLeft, y: node.offsetTop }] : [];
  });
}

export function useReorderMotion<T extends HTMLElement>() {
  const container = useRef<T>(null);
  const previous = useRef<Map<string, { x: number; y: number }> | null>(null);

  function capture() {
    previous.current = allowsMotion()
      ? new Map(measure(container.current).map(({ id, x, y }) => [id, { x, y }]))
      : null;
  }

  useLayoutEffect(() => {
    const before = previous.current;
    if (!before) return;
    const nodes = measure(container.current);
    const priorOrder = [...before.keys()];
    if (nodes.length === before.size && nodes.every(({ id }, index) => id === priorOrder[index])) return;
    previous.current = null;
    if (!allowsMotion() || before.size !== nodes.length || nodes.some(({ id }) => !before.has(id))) return;

    for (const { node, id, x, y } of nodes) {
      const start = before.get(id);
      if (!start) continue;
      const running = node.getAnimations().find((animation) => animation.id === "orbi-reorder");
      const [shiftX, shiftY] = running ? getComputedStyle(node).translate.split(" ").map(parseFloat) : [];
      const dx = start.x - x + (shiftX || 0);
      const dy = start.y - y + (shiftY || 0);
      running?.cancel();
      if (!dx && !dy) continue;
      const animation = animate(node, [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 230, easing });
      animation.id = "orbi-reorder";
    }
  });

  return [container, capture] as const;
}
