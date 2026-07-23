/**
 * Lightweight web lookup via DuckDuckGo Instant Answer + Wikipedia.
 * No API keys required.
 */

interface Source {
  title: string;
  url: string;
  snippet: string;
}

async function duckDuckGo(query: string): Promise<Source[]> {
  const url =
    `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}` +
    `&format=json&no_html=1&skip_disambig=1`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    AbstractText?: string;
    AbstractURL?: string;
    Heading?: string;
    RelatedTopics?: Array<{ Text?: string; FirstURL?: string } | { Topics?: unknown }>;
  };

  const sources: Source[] = [];
  if (data.AbstractText && data.AbstractURL) {
    sources.push({
      title: data.Heading || "DuckDuckGo",
      url: data.AbstractURL,
      snippet: data.AbstractText.slice(0, 400),
    });
  }

  for (const topic of data.RelatedTopics ?? []) {
    if ("Text" in topic && topic.Text && topic.FirstURL) {
      sources.push({
        title: topic.Text.slice(0, 80),
        url: topic.FirstURL,
        snippet: topic.Text.slice(0, 200),
      });
    }
    if (sources.length >= 3) break;
  }
  return sources;
}

async function wikipedia(query: string): Promise<Source[]> {
  const searchUrl =
    `https://en.wikipedia.org/w/api.php?action=opensearch&limit=3&namespace=0` +
    `&search=${encodeURIComponent(query)}`;
  const searchRes = await fetch(searchUrl, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!searchRes.ok) return [];
  const searchData = (await searchRes.json()) as [
    string,
    string[],
    string[],
    string[],
  ];
  const titles = searchData[1] ?? [];
  const urls = searchData[3] ?? [];
  if (titles.length === 0) return [];

  const title = titles[0];
  const summaryRes = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    { signal: AbortSignal.timeout(8000) },
  );
  if (!summaryRes.ok) {
    return titles.slice(0, 3).map((t, i) => ({
      title: t,
      url: urls[i] ?? "",
      snippet: "",
    }));
  }
  const summary = (await summaryRes.json()) as {
    title?: string;
    extract?: string;
    content_urls?: { desktop?: { page?: string } };
  };

  return [
    {
      title: summary.title ?? title,
      url: summary.content_urls?.desktop?.page ?? urls[0] ?? "",
      snippet: (summary.extract ?? "").slice(0, 400),
    },
  ];
}

export async function runWebSearch(query: string): Promise<string> {
  try {
    const [ddg, wiki] = await Promise.all([
      duckDuckGo(query).catch(() => [] as Source[]),
      wikipedia(query).catch(() => [] as Source[]),
    ]);

    const seen = new Set<string>();
    const sources: Source[] = [];
    for (const s of [...wiki, ...ddg]) {
      if (!s.url || seen.has(s.url)) continue;
      seen.add(s.url);
      sources.push(s);
      if (sources.length >= 4) break;
    }

    if (sources.length === 0) {
      return "[Web Search]\nNo reliable results found. Answer from general knowledge and note uncertainty.";
    }

    const summary = sources
      .map(
        (s, i) =>
          `${i + 1}. ${s.title}\n   ${s.snippet || "(no snippet)"}\n   Source: ${s.url}`,
      )
      .join("\n");

    return (
      `[Web Search — concise results for: ${query}]\n${summary}\n` +
      `Use these sources; cite URLs when relevant.`
    );
  } catch (error) {
    console.error("[tools/webSearch]", error);
    return "[Web Search]\nLookup failed. Answer from general knowledge and note uncertainty.";
  }
}
