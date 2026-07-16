import type { ModelOption } from "@/types/chat";

// Cache the fetched free models for the lifetime of the server process so we
// only hit OpenRouter once per session (not on every request).
let cache: ModelOption[] | null = null;

interface OpenRouterModel {
  id: string;
  name?: string;
}

/**
 * GET /api/models
 *
 * Returns the list of free OpenRouter models (id ending in `:free`), sorted
 * alphabetically by name. Cached in-process after the first fetch.
 */
export async function GET() {
  if (cache) {
    return Response.json({ models: cache });
  }

  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      // Revalidate at most once per hour if the server persists.
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return Response.json({ models: [] }, { status: 200 });
    }

    const data: { data?: OpenRouterModel[] } = await res.json();
    const models: ModelOption[] = (data.data ?? [])
      .filter((m) => m.id.endsWith(":free"))
      .map((m) => ({
        id: m.id,
        // Fall back to the id if the API omits a name.
        name: (m.name ?? m.id).replace(/\s*\(free\)\s*$/i, ""),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    cache = models;
    return Response.json({ models });
  } catch {
    return Response.json({ models: [] }, { status: 200 });
  }
}
