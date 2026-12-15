"use client";

import {
  BookOpenCheck,
  Database,
  HelpCircle,
  Loader2,
  Moon,
  Sun,
  Trash2,
} from "lucide-react";

export interface IndexStatusInfo {
  configured: boolean;
  missingVars?: string[];
  namespace: string;
  vectorCount: number;
  totalVectorCount: number;
  dimension: number;
  indexName: string;
}

interface HeaderProps {
  stats: IndexStatusInfo | null;
  loadingStats: boolean;
  loadingSample: boolean;
  clearingIndex: boolean;
  onLoadSample: () => void;
  onClearIndex: () => void;
  onToggleTheme: () => void;
  onOpenHelp: () => void;
}

export function Header({
  stats,
  loadingStats,
  loadingSample,
  clearingIndex,
  onLoadSample,
  onClearIndex,
  onToggleTheme,
  onOpenHelp,
}: HeaderProps) {
  const isUnconfigured = stats !== null && !stats.configured;
  const vectorCount = stats?.vectorCount ?? 0;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/90 bg-white/90 backdrop-blur-md transition-colors dark:border-zinc-800/90 dark:bg-zinc-950/95">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Brand & Mode Identity */}
        <div className="flex items-center gap-3.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-100 shadow-sm transition-transform duration-200 hover:scale-105 dark:border-zinc-700 dark:bg-zinc-900">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            >
              <path
                d="M4 6.5L12 3L20 6.5V12.5C20 16.9 16.6 20.5 12 21.5C7.4 20.5 4 16.9 4 12.5V6.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
              />
              <circle cx="12" cy="11.5" r="2.25" fill="currentColor" />
            </svg>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              CiteLens HAI
            </h1>
            <span className="hidden h-3.5 w-px bg-zinc-200 sm:inline-block dark:bg-zinc-800" />
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Explainable Mini RAG ·{" "}
              <span className="text-zinc-700 dark:text-zinc-300">
                AI-Assist, Human-Verified
              </span>
            </p>
          </div>
        </div>

        {/* Index Telemetry & Primary Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 font-mono text-[11px] tabular-nums transition-colors ${
              isUnconfigured
                ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:border-amber-500/30 dark:text-amber-300"
                : vectorCount > 0
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/30 dark:text-emerald-300"
                  : "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
            }`}
            title={
              isUnconfigured
                ? `Missing env vars: ${stats?.missingVars?.join(", ")}`
                : `Index: ${stats?.indexName ?? "citelens-mini-rag"} (${stats?.namespace ?? "default"})`
            }
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isUnconfigured
                  ? "bg-amber-500 dark:bg-amber-400"
                  : vectorCount > 0
                    ? "animate-pulse bg-emerald-500 dark:bg-emerald-400"
                    : "bg-zinc-400 dark:bg-zinc-500"
              }`}
            />
            <Database className="h-3 w-3 opacity-80" />
            {loadingStats ? (
              <span>Checking index...</span>
            ) : isUnconfigured ? (
              <span>API Keys Required</span>
            ) : (
              <span>
                {vectorCount} {vectorCount === 1 ? "vector" : "vectors"} ·{" "}
                {stats?.indexName ?? "citelens-mini-rag"}
              </span>
            )}
          </div>

          <div className="hidden h-4 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample || clearingIndex}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            {loadingSample ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BookOpenCheck className="h-3.5 w-3.5" />
            )}
            {loadingSample ? "Indexing Playbook..." : "Load Sample Playbook"}
          </button>

          <button
            type="button"
            onClick={onClearIndex}
            disabled={clearingIndex || loadingSample || vectorCount === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-all hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-rose-200"
          >
            {clearingIndex ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Clear Index
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-all hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-700 active:scale-[0.98] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-emerald-300"
            title="How to use CiteLens HAI"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">How to Use</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle dark and light theme"
            title="Switch Dark / Light theme"
            className="inline-flex cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-700 transition-all hover:border-zinc-400 hover:bg-zinc-100 active:scale-95 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
          >
            <Sun className="hidden h-3.5 w-3.5 text-amber-400 dark:inline" />
            <Moon className="inline h-3.5 w-3.5 text-zinc-700 dark:hidden" />
          </button>
        </div>
      </div>
    </header>
  );
}
