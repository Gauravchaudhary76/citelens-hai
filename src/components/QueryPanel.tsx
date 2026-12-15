"use client";

import { FormEvent } from "react";
import { ArrowUpRight, Loader2, RotateCcw, Search } from "lucide-react";

export const SAMPLE_QUERIES = [
  {
    id: "Q1",
    tag: "FACTUAL",
    label: "Onboarding & Nesting Gate",
    query:
      "What are the onboarding and nesting requirements before an agent goes live?",
  },
  {
    id: "Q2",
    tag: "SYNTHESIS",
    label: "HAI Loop · KYC/AML · QA",
    query:
      "How does the 4-step HAI workflow handle KYC/AML edge cases and quality assurance?",
  },
  {
    id: "Q3",
    tag: "REFUSAL GATE",
    label: "Out-of-Scope Guardrail",
    query: "What is the company's 2027 stock dividend payout ratio?",
  },
];

interface QueryPanelProps {
  query: string;
  loading: boolean;
  excludedCount: number;
  hasExclusionChanges: boolean;
  onQueryChange: (value: string) => void;
  onSubmit: (queryOverride?: string) => void;
  onRerunWithSelected: () => void;
  onResetExclusions: () => void;
}

export function QueryPanel({
  query,
  loading,
  excludedCount,
  hasExclusionChanges,
  onQueryChange,
  onSubmit,
  onRerunWithSelected,
  onResetExclusions,
}: QueryPanelProps) {
  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <div className="border-b border-zinc-200 bg-white transition-colors dark:border-zinc-800/90 dark:bg-zinc-950/80">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3 dark:border-zinc-800/70">
        <div>
          <span className="block text-[10px] font-semibold tracking-[0.09em] text-zinc-500 uppercase">
            02 · Retrieval & Grounding Console
          </span>
          <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Ask & Verify Knowledge Base
          </h2>
        </div>

        <div className="hidden items-center gap-1.5 font-mono text-[10px] text-zinc-500 sm:flex">
          <span className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            embed-v5.0-fast
          </span>
          <span>→</span>
          <span className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            topK=20 / MMR k=10
          </span>
          <span>→</span>
          <span className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            rerank-v5.0-fast
          </span>
          <span>→</span>
          <span className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            gpt-oss-120b
          </span>
        </div>
      </div>

      <div className="space-y-3.5 p-5">
        <form onSubmit={handleFormSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              id="rag-query-input"
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Ask a policy, SLA, escalation threshold, or security compliance question..."
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-2.5 pr-4 pl-10 text-sm text-zinc-900 transition placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:border-zinc-500 dark:focus:bg-zinc-900"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-md bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Executing...
              </>
            ) : (
              "Run Query"
            )}
          </button>
        </form>

        {/* Animated Live Execution Progress Strip */}
        {loading && (
          <div className="animate-fade-slide overflow-hidden rounded-md border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-2.5">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 animate-ping rounded-full bg-emerald-500" />
                Running RAG Pipeline: Embed → Vector Top-20 → MMR → Cohere Rerank → Groq LLM
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-emerald-500/20">
              <div className="animate-shimmer h-full w-2/5 rounded-full bg-emerald-500" />
            </div>
          </div>
        )}

        {/* Sample Query Prompt Cards */}
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          {SAMPLE_QUERIES.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={loading}
              onClick={() => {
                onQueryChange(item.query);
                onSubmit(item.query);
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-md border border-zinc-200 bg-zinc-50/70 p-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-400 hover:bg-white hover:shadow-sm disabled:opacity-50 dark:border-zinc-800/90 dark:bg-zinc-900/40 dark:hover:border-zinc-600 dark:hover:bg-zinc-900"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[9px] font-semibold tracking-wider uppercase ${
                    item.tag === "REFUSAL GATE"
                      ? "text-rose-600 dark:text-rose-400"
                      : item.tag === "SYNTHESIS"
                        ? "text-amber-600 dark:text-amber-300"
                        : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {item.id} · {item.tag}
                </span>
                <ArrowUpRight className="h-3 w-3 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-700 dark:text-zinc-600 dark:group-hover:text-zinc-300" />
              </div>
              <p className="line-clamp-2 text-[11px] leading-snug text-zinc-600 group-hover:text-zinc-900 dark:text-zinc-300 dark:group-hover:text-zinc-100">
                {item.query}
              </p>
            </button>
          ))}
        </div>

        {/* HITL Exclusion Banner */}
        {(excludedCount > 0 || hasExclusionChanges) && (
          <div className="animate-fade-slide flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
            <span>
              Human-in-the-Loop Override:{" "}
              <strong className="font-mono">{excludedCount}</strong> chunk
              {excludedCount === 1 ? "" : "s"} excluded from generation context.
            </span>
            <div className="flex items-center gap-2">
              {hasExclusionChanges && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={onRerunWithSelected}
                  className="cursor-pointer rounded bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-50"
                >
                  Re-run Answer with Selected Sources
                </button>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={onResetExclusions}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-500/40 px-2.5 py-1 text-[11px] font-medium text-amber-800 transition hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-200"
              >
                <RotateCcw className="h-3 w-3" />
                Restore All
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
