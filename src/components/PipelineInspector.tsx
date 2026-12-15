"use client";

import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckSquare,
  GitCompare,
  Layers,
  Minus,
  RefreshCw,
} from "lucide-react";
import { PipelineTraceRow, RerankedCitation } from "@/lib/types";

interface PipelineInspectorProps {
  citations: RerankedCitation[];
  traceRows: PipelineTraceRow[];
  excludedIds: string[];
  activeCitationIndex: number | null;
  hasExclusionChanges: boolean;
  loadingQuery: boolean;
  onToggleChunk: (chunkId: string) => void;
  onRerunWithSelected: () => void;
}

function RankShiftBadge({ shift }: { shift: number }) {
  if (shift > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
        <ArrowUpRight className="h-3 w-3" />+{shift}
      </span>
    );
  }
  if (shift < 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-700 tabular-nums dark:text-amber-300">
        <ArrowDownRight className="h-3 w-3" />
        {shift}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
      <Minus className="h-3 w-3" />0
    </span>
  );
}

export function PipelineInspector({
  citations,
  traceRows,
  excludedIds,
  activeCitationIndex,
  hasExclusionChanges,
  loadingQuery,
  onToggleChunk,
  onRerunWithSelected,
}: PipelineInspectorProps) {
  const [activeTab, setActiveTab] = useState<"sources" | "trace">("sources");
  const excludedSet = new Set(excludedIds);

  return (
    <section className="animate-fade-slide rounded-md border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/40">
      {/* Tab Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 dark:border-zinc-800">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveTab("sources")}
            className={`relative inline-flex cursor-pointer items-center gap-2 py-3 text-xs font-semibold transition ${
              activeTab === "sources"
                ? "text-zinc-900 dark:text-zinc-100"
                : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            Cited Sources (HITL)
            <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
              {citations.length}
            </span>
            {activeTab === "sources" && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-emerald-500 dark:bg-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("trace")}
            className={`relative inline-flex cursor-pointer items-center gap-2 py-3 text-xs font-semibold transition ${
              activeTab === "trace"
                ? "text-zinc-900 dark:text-zinc-100"
                : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
            }`}
          >
            <GitCompare className="h-3.5 w-3.5" />
            Pipeline Trace (MMR → Rerank)
            <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
              {traceRows.length}
            </span>
            {activeTab === "trace" && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-emerald-500 dark:bg-emerald-400" />
            )}
          </button>
        </div>

        {hasExclusionChanges && (
          <button
            type="button"
            disabled={loadingQuery}
            onClick={onRerunWithSelected}
            className="my-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded bg-amber-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingQuery ? "animate-spin" : ""}`}
            />
            Re-run Answer with Selected Sources
          </button>
        )}
      </div>

      {/* Tab Body */}
      <div className="p-4">
        {activeTab === "sources" ? (
          citations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center text-xs text-zinc-500">
              <Layers className="mb-2 h-5 w-5 text-zinc-400 dark:text-zinc-600" />
              No source chunks returned for this query.
            </div>
          ) : (
            <div className="space-y-3">
              {citations.map((citation, idx) => {
                const isIncluded = !excludedSet.has(citation.id);
                const isHighlighted = activeCitationIndex === citation.index;
                const scorePct = Math.max(
                  4,
                  Math.min(100, Math.round(citation.rerankScore * 100))
                );

                return (
                  <article
                    key={citation.id}
                    id={`citation-source-${citation.index}`}
                    style={{ animationDelay: `${idx * 45}ms` }}
                    className={`animate-fade-slide rounded-md border transition-all duration-200 ${
                      isHighlighted
                        ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/30 dark:border-emerald-400 dark:bg-emerald-950/20"
                        : isIncluded
                          ? "border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/80 dark:hover:border-zinc-700"
                          : "border-zinc-200/70 bg-zinc-100/40 opacity-55 dark:border-zinc-800/60 dark:bg-zinc-950/30"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800/80">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          [{citation.index}]
                        </span>
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {citation.title}
                        </span>
                        <span className="text-zinc-400 dark:text-zinc-600">/</span>
                        <span className="text-xs text-zinc-700 dark:text-zinc-300">
                          {citation.section}
                        </span>
                        <span className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                          Chunk #{citation.position}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-2 rounded border border-zinc-200 bg-white px-2 py-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                          <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                            Rerank
                          </span>
                          <div className="h-1.5 w-12 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div
                              className="h-full bg-emerald-500 transition-all duration-500 dark:bg-emerald-400"
                              style={{ width: `${scorePct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                            {citation.rerankScore.toFixed(3)}
                          </span>
                        </div>

                        <span className="rounded border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-600 tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                          Vector #{citation.vectorRank} → Rerank #
                          {citation.rerankRank}
                        </span>

                        <RankShiftBadge shift={citation.rankShift} />
                      </div>
                    </div>

                    <p className="whitespace-pre-wrap px-4 py-3 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {citation.text}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-100/60 px-4 py-2 text-[11px] dark:border-zinc-800/70 dark:bg-zinc-900/30">
                      <span className="font-mono text-zinc-500">
                        {citation.id} · {citation.source}
                      </span>

                      <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white">
                        <input
                          type="checkbox"
                          checked={isIncluded}
                          onChange={() => onToggleChunk(citation.id)}
                          className="h-3.5 w-3.5 cursor-pointer rounded border-zinc-300 bg-white accent-emerald-600 dark:border-zinc-600 dark:bg-zinc-900 dark:accent-emerald-400"
                        />
                        Include in Context
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : traceRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            No MMR or Rerank trace rows recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded border border-zinc-200 dark:border-zinc-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase dark:border-zinc-800 dark:bg-zinc-950">
                  <th className="px-3 py-2.5">Chunk</th>
                  <th className="px-3 py-2.5">Section</th>
                  <th className="px-3 py-2.5 font-mono">Vector Rank</th>
                  <th className="px-3 py-2.5 font-mono">MMR Rank</th>
                  <th className="px-3 py-2.5 font-mono">Rerank Rank</th>
                  <th className="px-3 py-2.5 font-mono">Rank Shift</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 bg-white tabular-nums dark:divide-zinc-800/70 dark:bg-zinc-950/60">
                {traceRows.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition hover:bg-zinc-50 dark:hover:bg-zinc-900/60 ${
                      row.selectedForContext
                        ? "bg-emerald-500/[0.04] text-zinc-900 dark:text-zinc-200"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    <td className="px-3 py-2 font-mono text-[11px]">
                      #{row.position}
                    </td>
                    <td
                      className="max-w-xs truncate px-3 py-2"
                      title={row.section}
                    >
                      {row.section}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      #{row.vectorRank} ({row.vectorScore.toFixed(3)})
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      #{row.mmrRank} ({row.mmrScore.toFixed(3)})
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      {row.rerankRank !== null && row.rerankScore !== null
                        ? `#${row.rerankRank} (${row.rerankScore.toFixed(3)})`
                        : "—"}
                    </td>
                    <td className="px-3 py-2">
                      {row.rankShift !== null ? (
                        <RankShiftBadge shift={row.rankShift} />
                      ) : (
                        <span className="font-mono text-[11px] text-zinc-500">
                          —
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {row.selectedForContext ? (
                        <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                          Context [{row.rerankRank}]
                        </span>
                      ) : (
                        <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
                          Filtered
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
