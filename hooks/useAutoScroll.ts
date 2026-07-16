"use client";

import { useEffect, useRef } from "react";

/** Find the nearest scrollable ancestor of an element (or the element itself). */
function getScrollParent(el: HTMLElement): HTMLElement {
  let node: HTMLElement | null = el;
  while (node) {
    const style = getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return el;
}

/**
 * Keeps a scroll container pinned to the bottom as its dependencies change.
 *
 * Attach the returned ref to the content element and pass the values that
 * should trigger a re-scroll (e.g. the messages array) as `deps`. It scrolls
 * the nearest scrollable ancestor (falling back to the element itself), so it
 * works whether the ref element or a parent is the scroll container. Used by
 * the message list so streamed tokens stay in view.
 */
export function useAutoScroll<T extends HTMLElement = HTMLDivElement>(
  deps: unknown[],
) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const scroller = getScrollParent(el);
    scroller.scrollTop = scroller.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}
