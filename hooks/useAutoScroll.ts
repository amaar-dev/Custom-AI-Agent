"use client";

import { useEffect, useRef } from "react";

/**
 * Keeps a scroll container pinned to the bottom as its dependencies change.
 *
 * Generic and reusable: attach the returned ref to a scrollable element and
 * pass the values that should trigger a re-scroll (e.g. the messages array)
 * as `deps`. Used by the message list so streamed tokens stay in view.
 *
 * This preserves current behavior while making auto-scroll a reusable concern.
 */
export function useAutoScroll<T extends HTMLElement = HTMLDivElement>(
  deps: unknown[],
) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}
