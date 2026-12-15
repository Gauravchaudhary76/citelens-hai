"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  GitBranch,
  HelpCircle,
  Scale,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AnswerCard } from "@/components/AnswerCard";
import { Header, IndexStatusInfo } from "@/components/Header";
import { HowToUseModal } from "@/components/HowToUseModal";
import { IngestPanel } from "@/components/IngestPanel";
import { PipelineInspector } from "@/components/PipelineInspector";
import { QueryPanel, SAMPLE_QUERIES } from "@/components/QueryPanel";
import { IngestResponse, QueryResponse } from "@/lib/types";

interface ToastState {
  type: "success" | "error";
  message: string;
}

const PIPELINE_STAGES = [
  {
    step: "01",
    title: "Recursive Chunk",
    spec: "900 tok · 15% overlap",
    detail: "Heading-preserving SHA-256 chunks",
  },
  {
    step: "02",
    title: "Pinecone Top-20",
    spec: "1024-dim · cosine",
    detail: "Cohere embed-v5.0-fast vectors",
  },
  {
    step: "03",
    title: "MMR Diversity",
    spec: "λ = 0.7 · k = 10",
    detail: "Deduplicates near-identical matches",
  },
  {
    step: "04",
    title: "Cohere Rerank",
    spec: "topN = 5 · gate ≥ 0.25",
    detail: "Cross-encoder score + rank shift Δ",
  },
  {
    step: "05",
    title: "HITL & Grounding",
    spec: "gpt-oss-120b · T=0.1",
    detail: "Inline [n] citations + exclusion loop",
  },
];

export default function HomePage() {
  const [stats, setStats] = useState<IndexStatusInfo | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingSample, setLoadingSample] = useState(false);
  const [clearingIndex, setClearingIndex] = useState(false);

  const [lastIngest, setLastIngest] = useState<IngestResponse | null>(null);
  const [query, setQuery] = useState("");
  const [loadingQuery, setLoadingQuery] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [queryResponse, setQueryResponse] = useState<QueryResponse | null>(null);

  const [appliedExcludedIds, setAppliedExcludedIds] = useState<string[]>([]);
  const [draftExcludedIds, setDraftExcludedIds] = useState<string[]>([]);
  const [activeCitationIndex, setActiveCitationIndex] = useState<number | null>(
    null
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const refreshStats = useCallback(async () => {
    try {
      const res = await fetch("/api/documents", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as IndexStatusInfo;
      setStats(data);
    } catch {
      // Silently preserve state on transient network error
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    // Sync persisted theme preference without causing SSR hydration mismatch
    try {
      const savedTheme = localStorage.getItem("citelens-theme");
      if (savedTheme === "light") {
        document.documentElement.classList.remove("dark");
      } else if (savedTheme === "dark") {
        document.documentElement.classList.add("dark");
      }
    } catch {
      // Ignore storage access restrictions
    }

    let active = true;
    fetch("/api/documents", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok || !active) return;
        const data = (await res.json()) as IndexStatusInfo;
        if (active) setStats(data);
      })
      .catch(() => {
        // Silently preserve state on transient network error
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleToggleTheme() {
    const isDark = document.documentElement.classList.contains("dark");
    const nextDark = !isDark;
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("citelens-theme", nextDark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }

  async function handleLoadSample() {
    setLoadingSample(true);
    setToast(null);
    try {
      const res = await fetch("/api/sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load sample playbook.");
      }

      const ingestResult = data as IngestResponse;
      setLastIngest(ingestResult);
      setToast({
        type: "success",
        message: `Sample Playbook indexed: ${ingestResult.chunksCreated} chunks (${ingestResult.avgTokens} avg tokens) in ${ingestResult.timingsMs.total}ms.`,
      });
      await refreshStats();
    } catch (err) {
      setToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to load sample playbook.",
      });
    } finally {
      setLoadingSample(false);
    }
  }

  async function handleClearIndex() {
    setClearingIndex(true);
    setToast(null);
    try {
      const res = await fetch("/api/documents", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to clear namespace.");
      }
      setLastIngest(null);
      setQueryResponse(null);
      setAppliedExcludedIds([]);
      setDraftExcludedIds([]);
      setToast({
        type: "success",
        message: "Pinecone namespace cleared. Index is now empty.",
      });
      await refreshStats();
    } catch (err) {
      setToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to clear namespace.",
      });
    } finally {
      setClearingIndex(false);
    }
  }

  async function runQuery(
    queryOverride?: string,
    excludedOverride?: string[]
  ) {
    const activeQuery = (queryOverride ?? query).trim();
    if (!activeQuery) return;

    const exclusions = excludedOverride ?? [];
    setLoadingQuery(true);
    setQueryError(null);
    setActiveCitationIndex(null);

    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: activeQuery,
          excludedChunkIds: exclusions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Query failed.");
      }

      setQueryResponse(data as QueryResponse);
      setAppliedExcludedIds(exclusions);
      setDraftExcludedIds(exclusions);
    } catch (err) {
      setQueryError(err instanceof Error ? err.message : "Query failed.");
    } finally {
      setLoadingQuery(false);
    }
  }

  function handleToggleChunk(chunkId: string) {
    setDraftExcludedIds((prev) =>
      prev.includes(chunkId)
        ? prev.filter((id) => id !== chunkId)
        : [...prev, chunkId]
    );
  }

  function handleCitationClick(citationIndex: number) {
    setActiveCitationIndex(citationIndex);
    const el = document.getElementById(`citation-source-${citationIndex}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  const hasExclusionChanges =
    draftExcludedIds.length !== appliedExcludedIds.length ||
    draftExcludedIds.some((id) => !appliedExcludedIds.includes(id));

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      <Header
        stats={stats}
        loadingStats={loadingStats}
        loadingSample={loadingSample}
        clearingIndex={clearingIndex}
        onLoadSample={handleLoadSample}
        onClearIndex={handleClearIndex}
        onToggleTheme={handleToggleTheme}
        onOpenHelp={() => setHelpOpen(true)}
      />

      {toast && (
        <div className="animate-fade-slide border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mx-auto max-w-[1440px] px-4 py-2 sm:px-6">
            <div
              className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2 text-xs ${
                toast.type === "success"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                )}
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="cursor-pointer rounded p-0.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Height Structural Split Workbench */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 border-x border-zinc-200 lg:grid-cols-[400px_1fr] dark:border-zinc-800/70">
        {/* Left Rail: Ingestion */}
        <IngestPanel
          lastIngest={lastIngest}
          onIngestSuccess={(result) => {
            setLastIngest(result);
            setToast({
              type: "success",
              message: `Indexed "${result.title}" into ${result.chunksCreated} chunks.`,
            });
            void refreshStats();
          }}
        />

        {/* Right Stage: Query + Results / Architecture */}
        <div className="flex min-w-0 flex-col bg-zinc-50 dark:bg-zinc-950">
          <QueryPanel
            query={query}
            loading={loadingQuery}
            excludedCount={draftExcludedIds.length}
            hasExclusionChanges={hasExclusionChanges}
            onQueryChange={setQuery}
            onSubmit={(override) => void runQuery(override, [])}
            onRerunWithSelected={() =>
              void runQuery(undefined, draftExcludedIds)
            }
            onResetExclusions={() => void runQuery(undefined, [])}
          />

          <div className="workbench-grid-bg flex-1 p-5">
            {queryError && (
              <div className="animate-fade-slide mb-4 flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-800 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{queryError}</span>
              </div>
            )}

            {queryResponse ? (
              <div className="space-y-4">
                <AnswerCard
                  response={queryResponse}
                  onCitationClick={handleCitationClick}
                />
                <PipelineInspector
                  citations={queryResponse.citations}
                  traceRows={queryResponse.pipelineTrace.rows}
                  excludedIds={draftExcludedIds}
                  activeCitationIndex={activeCitationIndex}
                  hasExclusionChanges={hasExclusionChanges}
                  loadingQuery={loadingQuery}
                  onToggleChunk={handleToggleChunk}
                  onRerunWithSelected={() =>
                    void runQuery(undefined, draftExcludedIds)
                  }
                />
              </div>
            ) : (
              <div className="animate-fade-slide space-y-5">
                {/* 5-Stage Architecture Execution Strip */}
                <div className="rounded-md border border-zinc-200 bg-white shadow-sm dark:border-zinc-800/90 dark:bg-zinc-950/90">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800/80">
                    <span className="text-[10px] font-semibold tracking-[0.09em] text-zinc-500 uppercase">
                      Execution Architecture · Explainable RAG Loop
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      namespace: {stats?.namespace ?? "default"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 divide-y divide-zinc-200 sm:grid-cols-5 sm:divide-x sm:divide-y-0 dark:divide-zinc-800/80">
                    {PIPELINE_STAGES.map((stage) => (
                      <div
                        key={stage.step}
                        className="p-3.5 transition hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
                      >
                        <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {stage.step}
                          </span>
                          <span className="text-zinc-400 dark:text-zinc-600">
                            STAGE
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {stage.title}
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-zinc-600 dark:text-zinc-400">
                          {stage.spec}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-snug text-zinc-500">
                          {stage.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Human-Verified Capabilities & How to Use Walkthrough */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800/90 dark:bg-zinc-950/90">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-[10px] font-semibold tracking-[0.09em] text-zinc-500 uppercase">
                        Human-in-the-Loop Controls
                      </span>
                      <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
                    </div>
                    <ul className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                      <li className="flex items-start gap-2.5">
                        <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          <strong className="text-zinc-900 dark:text-zinc-200">
                            Interactive Citation Anchors:
                          </strong>{" "}
                          Click any inline{" "}
                          <code className="font-mono text-emerald-700 dark:text-emerald-300">
                            [1]
                          </code>{" "}
                          badge to highlight and jump directly to its verified
                          source chunk.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <GitBranch className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                        <span>
                          <strong className="text-zinc-900 dark:text-zinc-200">
                            Rank-Shift Telemetry:
                          </strong>{" "}
                          Inspect how Cohere Rerank promotes or demotes Pinecone
                          + MMR candidates (
                          <code className="font-mono text-zinc-700 dark:text-zinc-300">
                            Vector #7 → Rerank #1
                          </code>
                          ).
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                        <span>
                          <strong className="text-zinc-900 dark:text-zinc-200">
                            Graceful Refusal Gate:
                          </strong>{" "}
                          Queries scoring below{" "}
                          <code className="font-mono text-zinc-700 dark:text-zinc-300">
                            0.25
                          </code>{" "}
                          skip LLM generation to prevent fabricated policy
                          advice.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="flex flex-col justify-between rounded-md border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800/90 dark:bg-zinc-950/90">
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-[10px] font-semibold tracking-[0.09em] text-zinc-500 uppercase">
                          How to Use This App
                        </span>
                        <button
                          type="button"
                          onClick={() => setHelpOpen(true)}
                          className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          <HelpCircle className="h-3 w-3" />
                          Full Guide
                        </button>
                      </div>
                      <ol className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                        <li className="flex items-center justify-between border-b border-zinc-200 pb-2 dark:border-zinc-800/70">
                          <span>
                            1. Load the 6-section HAI Playbook (or upload .pdf/.md)
                          </span>
                          <button
                            type="button"
                            onClick={handleLoadSample}
                            disabled={loadingSample}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-zinc-300 bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-800 transition hover:border-emerald-500/60 hover:text-emerald-700 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:text-emerald-300"
                          >
                            <BookOpenCheck className="h-3 w-3" />
                            {loadingSample ? "Indexing..." : "Load Sample"}
                          </button>
                        </li>
                        <li className="flex items-center justify-between border-b border-zinc-200 pb-2 dark:border-zinc-800/70">
                          <span>
                            2. Run factual, synthesis, or refusal prompts above
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuery(SAMPLE_QUERIES[0].query);
                              void runQuery(SAMPLE_QUERIES[0].query, []);
                            }}
                            disabled={loadingQuery}
                            className="cursor-pointer rounded border border-zinc-300 bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-800 transition hover:border-emerald-500/60 hover:text-emerald-700 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:text-emerald-300"
                          >
                            Run Q1
                          </button>
                        </li>
                        <li className="flex items-center justify-between">
                          <span>
                            3. Uncheck any chunk & re-run grounded synthesis
                          </span>
                          <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-600">
                            HITL Loop
                          </span>
                        </li>
                      </ol>
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[10px] text-zinc-500 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:text-zinc-400">
                      <span>
                        Status:{" "}
                        {stats && !stats.configured
                          ? "Awaiting .env.local API keys"
                          : stats && stats.vectorCount > 0
                            ? `${stats.vectorCount} vectors ready in ${stats.namespace}`
                            : "Ready to ingest"}
                      </span>
                      <span className="text-zinc-400 dark:text-zinc-600">
                        v2.4
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Persistent Attribution Footer */}
      <footer className="border-t border-zinc-200 bg-white transition-colors dark:border-zinc-800/90 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 py-3 text-xs text-zinc-500 sm:flex-row sm:px-6 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Developed by{" "}
              <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                Gaurav Chaudhary
              </strong>
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">·</span>
            <a
              href="https://github.com/Gauravchaudhary76/citelens-hai"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] text-emerald-700 hover:underline dark:text-emerald-400"
            >
              GitHub Repository
            </a>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-500">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="cursor-pointer hover:text-zinc-900 hover:underline dark:hover:text-zinc-200"
            >
              How to Use
            </button>
            <span className="text-zinc-300 dark:text-zinc-700">·</span>
            <span>Next.js · Pinecone · Cohere v2 · Groq</span>
          </div>
        </div>
      </footer>

      <HowToUseModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
