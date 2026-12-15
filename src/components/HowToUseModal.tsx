"use client";

import {
  BookOpenCheck,
  CheckSquare,
  GitBranch,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";

interface HowToUseModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: "01",
    title: "Load or Ingest Knowledge",
    icon: BookOpenCheck,
    description:
      'Click "Load Sample Playbook" in the top bar for 1-click indexing of the 6-section HAI Operations Playbook, or paste text / upload .txt, .md, or .pdf files on the left panel.',
    note: "PDFs are extracted cleanly in your browser; chunks use deterministic SHA-256 IDs so re-ingesting never creates duplicates.",
  },
  {
    num: "02",
    title: "Ask a Question (or Click Q1–Q3)",
    icon: Search,
    description:
      "Type any policy, SLA, or compliance question—or click Q1 (Factual), Q2 (Multi-Chunk Synthesis), or Q3 (Refusal Gate) to see the pipeline execute.",
    note: "Queries embed via Cohere embed-v5.0-fast (1024-dim), retrieve Top-20 from Pinecone, diversify via MMR (λ=0.7, k=10), and rerank top 5.",
  },
  {
    num: "03",
    title: "Inspect Citations & Rank-Shift Telemetry",
    icon: GitBranch,
    description:
      "Click any inline [1] or [2] badge in the answer to smoothly scroll to and highlight the verified source snippet. Switch to the Pipeline Trace tab to inspect Vector → MMR → Rerank score shifts.",
    note: "If top rerank relevance falls below 0.25, CiteLens skips LLM generation and enters Graceful Refusal Mode.",
  },
  {
    num: "04",
    title: "Verify with Human-in-the-Loop (HITL) Overrides",
    icon: CheckSquare,
    description:
      'Uncheck "Include in Context" on any outdated or irrelevant chunk, then click "Re-run Answer with Selected Sources" to regenerate the grounded answer without that source.',
    note: "Click Restore All anytime to reset exclusions back to the full vector index.",
  },
];

export function HowToUseModal({ open, onClose }: HowToUseModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-slide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-use-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div>
            <span className="block font-mono text-[10px] font-semibold tracking-widest text-emerald-600 uppercase dark:text-emerald-400">
              Interactive Guide
            </span>
            <h2
              id="how-to-use-title"
              className="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
            >
              How to Use CiteLens HAI
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="cursor-pointer rounded-md p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-3 overflow-y-auto p-5">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="rounded-md border border-zinc-200 bg-zinc-50/70 p-3.5 transition hover:border-emerald-500/40 dark:border-zinc-800 dark:bg-zinc-900/50"
              >
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    {step.num}
                  </span>
                  <Icon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {step.title}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {step.description}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {step.note}
                </p>
              </div>
            );
          })}

          <div className="flex items-start gap-2.5 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Tip:</strong> Try excluding Source <code className="font-mono">[1]</code> on Q1 and clicking{" "}
              <em>Re-run Answer with Selected Sources</em> to watch the 0.25 evidence guardrail prevent hallucination in real time.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-5 py-3 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
          <span>Developed by Gaurav Chaudhary</span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
