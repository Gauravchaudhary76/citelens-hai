"use client";

import { useState, ChangeEvent, FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Upload,
} from "lucide-react";
import { extractTextFromFile } from "@/lib/pdfExtractor";
import { IngestResponse } from "@/lib/types";

interface IngestPanelProps {
  lastIngest: IngestResponse | null;
  onIngestSuccess: (result: IngestResponse) => void;
}

export function IngestPanel({
  lastIngest,
  onIngestSuccess,
}: IngestPanelProps) {
  const [mode, setMode] = useState<"paste" | "upload">("paste");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [text, setText] = useState("");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [extractingFile, setExtractingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setExtractingFile(true);
    setSelectedFileName(file.name);

    try {
      const extracted = await extractTextFromFile(file);
      setText(extracted);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.(txt|md|pdf)$/i, ""));
      }
      if (!source.trim()) {
        setSource(file.name);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to extract text from file."
      );
      setSelectedFileName(null);
    } finally {
      setExtractingFile(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!text.trim()) {
      setError("Paste text or upload a .txt, .md, or .pdf document first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          title: title.trim() || undefined,
          source: source.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to ingest document.");
      }

      onIngestSuccess(data as IngestResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ingestion failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const charCount = text.length;
  const estTokens = Math.ceil(charCount / 4);
  const payloadPct = Math.min(100, Math.round((charCount / (200 * 1024)) * 100));

  return (
    <aside className="flex flex-col border-b border-zinc-200 bg-white transition-colors lg:border-r lg:border-b-0 dark:border-zinc-800/90 dark:bg-zinc-950">
      {/* Section Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800/80">
        <div>
          <span className="block text-[10px] font-semibold tracking-[0.09em] text-zinc-500 uppercase">
            01 · Ingestion Pipeline
          </span>
          <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Knowledge Source Input
          </h2>
        </div>
        <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          SHA-256 IDs
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Segmented Mode Control */}
        <div className="grid grid-cols-2 rounded-md border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900/80">
          <button
            type="button"
            onClick={() => setMode("paste")}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[5px] px-3 py-1.5 text-xs font-medium transition-all ${
              mode === "paste"
                ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Paste Text
          </button>
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[5px] px-3 py-1.5 text-xs font-medium transition-all ${
              mode === "upload"
                ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload File
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                Document Title <span className="text-zinc-400 dark:text-zinc-600">(optional)</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. HAI Governance Playbook"
                className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 transition placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:border-zinc-500 dark:focus:bg-zinc-900"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                Source / URL <span className="text-zinc-400 dark:text-zinc-600">(optional)</span>
              </label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g. handbook-v2.4.md"
                className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 transition placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:border-zinc-500 dark:focus:bg-zinc-900"
              />
            </div>
          </div>

          {mode === "upload" && (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-4 py-4 text-center transition hover:border-emerald-500/60 hover:bg-zinc-100/70 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:border-zinc-500 dark:hover:bg-zinc-900/80">
              {extractingFile ? (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-500 dark:text-emerald-400" />
              ) : (
                <Upload className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              )}
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                {extractingFile
                  ? "Extracting document text..."
                  : selectedFileName
                    ? `Loaded: ${selectedFileName}`
                    : "Choose .txt, .md, or .pdf"}
              </span>
              <span className="text-[11px] text-zinc-500">
                PDFs are parsed client-side in your browser
              </span>
              <input
                type="file"
                accept=".txt,.md,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                {mode === "upload"
                  ? "Extracted / Editable Content"
                  : "Document Content"}
              </label>
              <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                {charCount.toLocaleString()} chars · ~{estTokens.toLocaleString()} tok
              </span>
            </div>
            <textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste Markdown or plain text policy documents here (max 200KB)..."
              className="w-full resize-y rounded-md border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs leading-relaxed text-zinc-900 transition placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200 dark:placeholder:text-zinc-600 dark:focus:border-zinc-500 dark:focus:bg-zinc-900"
            />
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-900">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${payloadPct}%` }}
              />
            </div>
          </div>

          {error && (
            <div className="animate-fade-slide flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || extractingFile || !text.trim()}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-emerald-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Chunking, Embedding & Upserting...
              </>
            ) : (
              "Ingest & Index"
            )}
          </button>
        </form>

        {/* Active Config Matrix */}
        <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
          <div className="mb-2 text-[10px] font-semibold tracking-[0.08em] text-zinc-500 uppercase">
            Active Index Configuration
          </div>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded border border-zinc-200 bg-zinc-200 font-mono text-[11px] dark:border-zinc-800/80 dark:bg-zinc-800/80">
            <div className="bg-white px-2.5 py-1.5 dark:bg-zinc-950">
              <div className="text-[10px] text-zinc-500">Chunk Window</div>
              <div className="text-zinc-800 dark:text-zinc-200">900 tok / 15%</div>
            </div>
            <div className="bg-white px-2.5 py-1.5 dark:bg-zinc-950">
              <div className="text-[10px] text-zinc-500">Vector Space</div>
              <div className="text-zinc-800 dark:text-zinc-200">1024-dim Cosine</div>
            </div>
            <div className="bg-white px-2.5 py-1.5 dark:bg-zinc-950">
              <div className="text-[10px] text-zinc-500">MMR Diversity</div>
              <div className="text-zinc-800 dark:text-zinc-200">λ=0.7 · k=10</div>
            </div>
            <div className="bg-white px-2.5 py-1.5 dark:bg-zinc-950">
              <div className="text-[10px] text-zinc-500">Evidence Gate</div>
              <div className="text-zinc-800 dark:text-zinc-200">Rerank ≥ 0.25</div>
            </div>
          </div>
        </div>

        {/* Post-Ingest Telemetry Receipt */}
        {lastIngest && (
          <div className="animate-fade-slide rounded-md border border-emerald-500/35 bg-emerald-500/10 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/5">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Index Receipt
              </span>
              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400/80">
                {lastIngest.docId}
              </span>
            </div>
            <p
              className="mb-2.5 truncate text-xs text-zinc-800 dark:text-zinc-200"
              title={lastIngest.title}
            >
              {lastIngest.title}
            </p>
            <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px] tabular-nums">
              <div className="rounded border border-zinc-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-950/90">
                <div className="text-[9px] text-zinc-500 uppercase">Chunks</div>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {lastIngest.chunksCreated}
                </div>
              </div>
              <div className="rounded border border-zinc-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-950/90">
                <div className="text-[9px] text-zinc-500 uppercase">Avg Tok</div>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {lastIngest.avgTokens}
                </div>
              </div>
              <div className="rounded border border-zinc-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-950/90">
                <div className="text-[9px] text-zinc-500 uppercase">Overlap</div>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {lastIngest.overlapPercent}%
                </div>
              </div>
              <div className="rounded border border-zinc-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-950/90">
                <div className="text-[9px] text-zinc-500 uppercase">Total</div>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {lastIngest.timingsMs.total}ms
                </div>
              </div>
            </div>
            <div className="mt-2 font-mono text-[10px] text-zinc-600 tabular-nums dark:text-zinc-500">
              Chunk {lastIngest.timingsMs.chunk}ms · Embed{" "}
              {lastIngest.timingsMs.embed}ms · Upsert{" "}
              {lastIngest.timingsMs.upsert}ms
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
