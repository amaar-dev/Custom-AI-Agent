"use client";

import { useEffect, useState } from "react";
import type { ModelOption } from "@/types/chat";
import { MODELS } from "@/lib/constants";

// Session-level cache shared across all hook consumers, so the model list is
// fetched at most once per browser session.
let cache: ModelOption[] | null = null;
let inflight: Promise<ModelOption[]> | null = null;

async function fetchModels(): Promise<ModelOption[]> {
  if (cache) return cache;
  if (inflight) return inflight;

  inflight = fetch("/api/models")
    .then((res) => (res.ok ? res.json() : { models: [] }))
    .then((data: { models?: ModelOption[] }) => {
      const models = data.models ?? [];
      // Fall back to the built-in list if the fetch returns nothing.
      cache = models.length > 0 ? models : MODELS;
      return cache;
    })
    .catch(() => {
      cache = MODELS;
      return cache;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/**
 * useModels — fetches the dynamic list of free OpenRouter models once per
 * session and caches it. Falls back to the built-in `MODELS` list on failure
 * so the selector always has options.
 */
export function useModels() {
  const [models, setModels] = useState<ModelOption[]>(cache ?? MODELS);
  const [loading, setLoading] = useState(cache === null);

  useEffect(() => {
    // Already cached: state was initialized from it, nothing to do.
    if (cache) return;
    let active = true;
    fetchModels().then((list) => {
      if (!active) return;
      setModels(list);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return { models, loading };
}
