import { formatError, formatOutput, isInteger, isPositiveInt, readArg, section } from "../format.ts";
import { QNX_DOCS_INDEX, type DocEntry } from "../data/docsIndex.ts";
import { textResult, type ToolDefinition } from "./types.ts";

/**
 * qnx_docs_search — search the bundled, curated index of official QNX SDP 8.0
 * documentation (fetched and verified on 2026-12-09, URLs point at
 * www.qnx.com/developers/docs/8.0). The index is local, so the tool works
 * offline and without the SDP; it returns matching passages with their URLs.
 *
 * Ranking: every query term that appears in title/keywords/snippet adds score;
 * ties break by index order (most fundamental references first).
 */

function scoreEntry(entry: DocEntry, terms: string[]): number {
  const haystackTitle = entry.title.toLowerCase();
  const haystackKeywords = entry.keywords.toLowerCase();
  const haystackSnippet = entry.snippet.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (haystackTitle.includes(term)) score += 3;
    if (haystackKeywords.includes(term)) score += 2;
    if (haystackSnippet.includes(term)) score += 1;
  }
  return score;
}

export const qnxDocsSearchTool: ToolDefinition = {
  name: "qnx_docs_search",
  description:
    "Search the locally cached QNX SDP 8.0 documentation (Quick Start, build system, drivers, slog2) and return matching passages with their URLs.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Search terms, e.g. 'slog2info' or 'buildfile qcc'" },
      limit: { type: "integer", minimum: 1, maximum: 20, default: 5 },
    },
    required: ["query"],
    additionalProperties: false,
  },
  async handler(args) {
    const queryRaw = readArg(args, "query", "", (v): v is string => typeof v === "string", "a non-empty string");
    if (typeof queryRaw !== "string")
      return textResult(formatError("qnx_docs_search rejected query.", queryRaw, 'Pass query="slog2info" or query="buildfile qcc".'), true);
    const query = queryRaw.trim();
    if (!query)
      return textResult(
        formatError("qnx_docs_search: empty query.", 'The "query" argument is blank.', 'Pass search terms, e.g. query="mkqnximage" or query="resource manager".'),
        true,
      );

    const limitRaw = readArg(args, "limit", 5, isPositiveInt, "an integer in 1..20");
    const limit = typeof limitRaw === "number" && isInteger(limitRaw) ? Math.min(Math.max(limitRaw, 1), 20) : 5;

    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 0);

    const ranked = QNX_DOCS_INDEX.map((entry, order) => ({ entry, order, score: scoreEntry(entry, terms) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score || a.order - b.order)
      .slice(0, limit);

    if (ranked.length === 0)
      return textResult(
        formatOutput({
          summary: `No matches for "${query}" in the ${QNX_DOCS_INDEX.length}-entry local index.`,
          details: { query, indexSize: QNX_DOCS_INDEX.length },
          body: QNX_DOCS_INDEX.slice(0, 5).map((e) => `- ${e.title}`).join("\n"),
          nextStep: "Try broader terms (e.g. 'qcc', 'slog2', 'buildfile', 'mkqnximage') or browse https://www.qnx.com/developers/docs/8.0/ directly.",
        }),
      );

    const body = ranked
      .map(
        (r, i) =>
          `${i + 1}. ${r.entry.title} (score ${r.score})\n   ${r.entry.snippet}\n   ${r.entry.url}`,
      )
      .join("\n");

    return textResult(
      formatOutput({
        summary: `${ranked.length} match(es) for "${query}" out of ${QNX_DOCS_INDEX.length} indexed entries.`,
        details: { query, limit, indexSize: QNX_DOCS_INDEX.length },
        body,
        nextStep: "Open a result URL for the full chapter; the index holds verified QNX SDP 8.0 sources only.",
      }),
    );
  },
};

// Section helper kept imported for parity with other tools' error layouts.
void section;