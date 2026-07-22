"use client";

import { useEffect, useState } from "react";
import type { ModelOption } from "@/types/chat";
import { MODELS } from "@/lib/constants";

let cache: ModelOption[] | null = null;
let inflight: Promise<ModelOption[]> | null = null;

async function fetchModels(): Promise<ModelOption[]> {
  if (cache) return cache;
  if (inflight) return inflight;

  inflight = fetch("/api/models")
    .then((res) => (res.ok ? res.json() : { models: [] }))
    .then((data: { models?: ModelOption[] }) => {
      const models = data.models ?? [];
      cache = models.length > 0 ? models : MODELS;
      return cache;
    })
    .catch((error) => {
      console.error("[useModels] Failed to load models", error);
      cache = MODELS;
      return cache;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function useModels() {
  const [models, setModels] = useState<ModelOption[]>(cache ?? MODELS);
  const [loading, setLoading] = useState(cache === null);

  useEffect(() => {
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
