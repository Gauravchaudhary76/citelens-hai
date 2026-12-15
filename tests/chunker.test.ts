import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { chunkDocument, computeDocId, estimateTokens } from "../src/lib/rag/chunker";

describe("chunker", () => {
  it("returns an empty array for empty or whitespace-only text", () => {
    expect(chunkDocument("")).toEqual([]);
    expect(chunkDocument("   \n\t  ")).toEqual([]);
  });

  it("produces deterministic doc IDs and chunk IDs for identical inputs", () => {
    const text = "## Overview\n\nDeterministic RAG pipelines avoid duplicate vectors.";
    const first = chunkDocument(text, {
      title: "Policy Doc",
      source: "policy.md",
      ingestedAt: "2026-01-01T00:00:00.000Z",
    });
    const second = chunkDocument(text, {
      title: "Policy Doc",
      source: "policy.md",
      ingestedAt: "2026-01-01T00:00:00.000Z",
    });

    expect(first).toHaveLength(1);
    expect(first[0].id).toBe(second[0].id);
    expect(first[0].docId).toBe(computeDocId(text, "Policy Doc", "policy.md"));
    expect(first[0].id).toBe(`${first[0].docId}_chunk_0`);
  });

  it("preserves markdown section headings across chunks and respects token bounds", () => {
    const sampleDocPath = path.resolve(process.cwd(), "eval/sample_doc.md");
    const sampleText = fs.readFileSync(sampleDocPath, "utf-8");

    const chunks = chunkDocument(sampleText, {
      title: "Enterprise HAI Operations & Governance Playbook (v2.4)",
      source: "eval/sample_doc.md",
      chunkSize: 900,
      overlapRatio: 0.15,
    });

    expect(chunks.length).toBeGreaterThanOrEqual(5);
    expect(chunks.length).toBeLessThanOrEqual(8);

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      expect(chunk.position).toBe(i);
      expect(chunk.id).toBe(`${chunk.docId}_chunk_${i}`);
      expect(chunk.tokenCount).toBeLessThanOrEqual(950);
      expect(chunk.section.length).toBeGreaterThan(0);
    }

    const sectionNames = chunks.map((c) => c.section);
    expect(
      sectionNames.some((s) =>
        s.includes("Agent Onboarding, Nesting, and Calibrated QA Framework")
      )
    ).toBe(true);
    expect(
      sectionNames.some((s) =>
        s.includes("Security, Compliance, and Data Privacy Controls")
      )
    ).toBe(true);
  });

  it("splits oversized sections cleanly with 15% word-boundary overlap", () => {
    const sentences = Array.from({ length: 45 }, (_, idx) => {
      return `Sentence number ${idx + 1} verifies that recursive token-aware chunking preserves complete words and maintains contextual continuity across split boundaries.`;
    });
    const longSection = `## Long Policy Section\n\n${sentences.join(" ")}`;

    const chunks = chunkDocument(longSection, {
      title: "Long Doc",
      source: "long.md",
      chunkSize: 220,
      overlapRatio: 0.15,
    });

    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) {
      expect(chunk.section).toBe("Long Policy Section");
      expect(chunk.tokenCount).toBeLessThanOrEqual(240);
      expect(estimateTokens(chunk.text)).toBe(chunk.tokenCount);
    }

    // Verify overlap: tail words of chunk 0 appear at the start of chunk 1
    const firstWords = chunks[0].text.split(/\s+/);
    const tailAnchor = firstWords.slice(-3).join(" ");
    expect(chunks[1].text).toContain(tailAnchor);
  });
});
