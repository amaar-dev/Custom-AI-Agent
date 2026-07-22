import type { ModelOption } from "@/types/chat";

let cache: ModelOption[] | null = null;

interface OpenRouterModel {
  id: string;
  name?: string;
}

export async function GET() {
  if (cache) {
    return Response.json({ models: cache });
  }

  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      console.error("[API /api/models] OpenRouter returned", res.status);
      return Response.json({ models: [] }, { status: 200 });
    }

    const data: { data?: OpenRouterModel[] } = await res.json();
    const models: ModelOption[] = (data.data ?? [])
      .filter((m) => m.id.endsWith(":free"))
      .map((m) => ({
        id: m.id,
        name: (m.name ?? m.id).replace(/\s*\(free\)\s*$/i, ""),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    cache = models;
    return Response.json({ models });
  } catch (error) {
    console.error("[API /api/models]", error);
    return Response.json({ models: [] }, { status: 200 });
  }
}
