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
    <div className="border-b border-zinc-800/90 bg-zinc-950/80">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/70 px-5 py-3">
        <div>
          <span className="block text-[10px] font-semibold tracking-[0.09em] text-zinc-500 uppercase">
            02 · Retrieval & Grounding Console
          </span>
          <h2 className="text-xs font-semibold text-zinc-100">
            Ask & Verify Knowledge Base
          </h2>
        </div>

        <div className="hidden items-center gap-1.5 font-mono text-[10px] text-zinc-500 sm:flex">
          <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-zinc-400">
            embed-v5.0-fast
          </span>
          <span>→</span>
          <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-zinc-400">
            topK=20 / MMR k=10
          </span>
          <span>→</span>
          <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-zinc-400">
            rerank-v5.0-fast
          </span>
          <span>→</span>
          <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-zinc-400">
            gpt-oss-120b
          </span>
        </div>
      </div>

      <div className="space-y-3.5 p-5">
        <form onSubmit={handleFormSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              id="rag-query-input"
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Ask a policy, SLA, escalation threshold, or security compliance question..."
              className="w-full rounded-md border border-zinc-800 bg-zinc-900/70 py-2.5 pr-4 pl-10 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:bg-zinc-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-md bg-zinc-100 px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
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
              className="group flex cursor-pointer flex-col justify-between rounded-md border border-zinc-800/90 bg-zinc-900/40 p-2.5 text-left transition hover:border-zinc-600 hover:bg-zinc-900 disabled:opacity-50"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[9px] font-semibold tracking-wider uppercase ${
                    item.tag === "REFUSAL GATE"
                      ? "text-rose-400"
                      : item.tag === "SYNTHESIS"
                        ? "text-amber-300"
                        : "text-emerald-400"
                  }`}
                >
                  {item.id} · {item.tag}
                </span>
                <ArrowUpRight className="h-3 w-3 text-zinc-600 transition group-hover:text-zinc-300" />
              </div>
              <p className="line-clamp-2 text-[11px] leading-snug text-zinc-300 group-hover:text-zinc-100">
                {item.query}
              </p>
            </button>
          ))}
        </div>

        {/* HITL Exclusion Banner */}
        {(excludedCount > 0 || hasExclusionChanges) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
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
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-400/40 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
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
