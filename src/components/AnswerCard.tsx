"use client";

import { Fragment, ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  ShieldAlert,
} from "lucide-react";
import { ConfidenceLevel, QueryResponse } from "@/lib/types";

interface AnswerCardProps {
  response: QueryResponse;
  onCitationClick: (citationIndex: number) => void;
}

function getConfidenceStyle(confidence: ConfidenceLevel) {
  switch (confidence) {
    case "High":
      return {
        badgeClass:
          "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/35 dark:text-emerald-300",
        label: "High Confidence",
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      };
    case "Medium":
      return {
        badgeClass:
          "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:border-amber-500/35 dark:text-amber-300",
        label: "Medium Confidence",
        icon: <AlertTriangle className="h-3.5 w-3.5" />,
      };
    case "Low":
      return {
        badgeClass:
          "border-yellow-500/40 bg-yellow-500/10 text-yellow-700 dark:border-yellow-500/35 dark:text-yellow-300",
        label: "Low Confidence",
        icon: <AlertTriangle className="h-3.5 w-3.5" />,
      };
    case "Insufficient Evidence":
    default:
      return {
        badgeClass:
          "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:border-rose-500/35 dark:text-rose-300",
        label: "No Answer — Insufficient Evidence",
        icon: <ShieldAlert className="h-3.5 w-3.5" />,
      };
  }
}

function renderInlineFormatting(
  text: string,
  validCitationNumbers: Set<number>,
  onCitationClick: (citationIndex: number) => void
): ReactNode[] {
  const tokenPattern = /(\[\d+\]|\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenPattern);

  return parts.map((part, idx) => {
    if (!part) return null;

    const citationMatch = part.match(/^\[(\d+)\]$/);
    if (citationMatch) {
      const citationNum = Number(citationMatch[1]);
      if (validCitationNumbers.has(citationNum)) {
        return (
          <button
            key={`cite-${idx}`}
            type="button"
            onClick={() => onCitationClick(citationNum)}
            className="mx-0.5 inline-flex cursor-pointer items-center rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0 font-mono text-[11px] font-semibold text-emerald-700 align-baseline transition-all hover:scale-105 hover:border-emerald-500 hover:bg-emerald-500/25 dark:text-emerald-300 dark:hover:text-emerald-100"
            title={`Inspect verified source [${citationNum}]`}
          >
            [{citationNum}]
          </button>
        );
      }
    }

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong
          key={`bold-${idx}`}
          className="font-semibold text-zinc-950 dark:text-zinc-50"
        >
          {renderInlineFormatting(
            part.slice(2, -2),
            validCitationNumbers,
            onCitationClick
          )}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={`code-${idx}`}
          className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[12px] text-emerald-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-emerald-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <Fragment key={`txt-${idx}`}>{part}</Fragment>;
  });
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(line.trim());
}

function renderFormattedAnswer(
  rawText: string,
  validCitationNumbers: Set<number>,
  onCitationClick: (citationIndex: number) => void
): ReactNode {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableRow(trimmed);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        bodyRows.push(parseTableRow(lines[i]));
        i += 1;
      }

      blocks.push(
        <div
          key={`table-${i}`}
          className="my-2 overflow-x-auto rounded border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/70"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-100 text-[11px] font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300">
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3 py-2">
                    {renderInlineFormatting(
                      h,
                      validCitationNumbers,
                      onCitationClick
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-zinc-800 dark:divide-zinc-800/70 dark:text-zinc-200">
              {bodyRows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="hover:bg-zinc-100/80 dark:hover:bg-zinc-900/40"
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 align-top leading-relaxed"
                    >
                      {renderInlineFormatting(
                        row[cIdx] ?? "",
                        validCitationNumbers,
                        onCitationClick
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h3
          key={`h-${i}`}
          className="pt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100"
        >
          {renderInlineFormatting(
            headingMatch[2],
            validCitationNumbers,
            onCitationClick
          )}
        </h3>
      );
      i += 1;
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="list-disc space-y-1.5 pl-5 text-zinc-800 dark:text-zinc-200"
        >
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatting(
                item,
                validCitationNumbers,
                onCitationClick
              )}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="list-decimal space-y-1.5 pl-5 text-zinc-800 dark:text-zinc-200"
        >
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatting(
                item,
                validCitationNumbers,
                onCitationClick
              )}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,3}\s+|[-*•]\s+|\d+\.\s+)/.test(lines[i].trim()) &&
      !(
        lines[i].trim().includes("|") &&
        i + 1 < lines.length &&
        isTableSeparator(lines[i + 1])
      )
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    blocks.push(
      <p key={`p-${i}`} className="leading-7 text-zinc-800 dark:text-zinc-100">
        {renderInlineFormatting(
          paraLines.join(" "),
          validCitationNumbers,
          onCitationClick
        )}
      </p>
    );
  }

  return <div className="space-y-3 text-[14px]">{blocks}</div>;
}

export function AnswerCard({ response, onCitationClick }: AnswerCardProps) {
  const style = getConfidenceStyle(response.confidence);
  const validNums = new Set(response.citations.map((c) => c.index));
  const { timingsMs, usage } = response.metrics;
  const totalSafe = Math.max(1, timingsMs.total);

  const embedPct = Math.round((timingsMs.embed / totalSafe) * 100);
  const retrievePct = Math.round((timingsMs.retrieveMmr / totalSafe) * 100);
  const rerankPct = Math.round((timingsMs.rerank / totalSafe) * 100);
  const llmPct = Math.max(0, 100 - embedPct - retrievePct - rerankPct);

  return (
    <section
      className={`animate-fade-slide rounded-md border shadow-sm transition-colors ${
        response.answered
          ? "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/50"
          : "border-rose-500/40 bg-rose-50/70 dark:border-rose-500/35 dark:bg-rose-950/15"
      }`}
    >
      {/* Card Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800/80">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-[11px] font-semibold ${style.badgeClass}`}
          >
            {style.icon}
            {style.label}
          </span>
          <span className="text-[11px] text-zinc-500">
            Grounded strictly in {response.citations.length} reranked source
            {response.citations.length === 1 ? "" : "s"}
          </span>
        </div>

        <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
          {response.pipelineTrace.vectorRetrieved} retrieved →{" "}
          {response.pipelineTrace.mmrSelected} MMR →{" "}
          {response.pipelineTrace.reranked} reranked
        </span>
      </div>

      {/* Grounded Answer Prose */}
      <div className="px-5 py-4">
        {renderFormattedAnswer(response.answer, validNums, onCitationClick)}
      </div>

      {/* Telemetry & Stage Latency Strip */}
      <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-950/60">
        <div className="mb-2 flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div
            className="bg-sky-500 transition-all duration-500 dark:bg-sky-400/80"
            style={{ width: `${embedPct}%` }}
            title={`Embed: ${timingsMs.embed}ms`}
          />
          <div
            className="bg-violet-500 transition-all duration-500 dark:bg-violet-400/80"
            style={{ width: `${retrievePct}%` }}
            title={`Retrieve + MMR: ${timingsMs.retrieveMmr}ms`}
          />
          <div
            className="bg-amber-500 transition-all duration-500 dark:bg-amber-400/80"
            style={{ width: `${rerankPct}%` }}
            title={`Rerank: ${timingsMs.rerank}ms`}
          />
          <div
            className="bg-emerald-500 transition-all duration-500 dark:bg-emerald-400/80"
            style={{ width: `${llmPct}%` }}
            title={`LLM: ${timingsMs.llm}ms`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-zinc-600 tabular-nums dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              Total: {timingsMs.total}ms
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500 dark:bg-sky-400" />
              Embed {timingsMs.embed}ms
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-500 dark:bg-violet-400" />
              Retrieve+MMR {timingsMs.retrieveMmr}ms
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
              Rerank {timingsMs.rerank}ms
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              LLM {timingsMs.llm}ms
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Coins className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {usage.totalTokens.toLocaleString()} tokens · ~$
              {usage.estimatedCostUsd.toFixed(4)} est.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
