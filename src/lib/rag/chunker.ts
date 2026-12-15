import crypto from "crypto";
import { DocumentChunk } from "../types";

export interface ChunkOptions {
  title?: string;
  source?: string;
  chunkSize?: number;
  overlapRatio?: number;
  ingestedAt?: string;
}

interface TextSegment {
  text: string;
  section: string;
  startsSection: boolean;
}

const HEADING_REGEX = /^(#{1,3})\s+(.+?)\s*$/;

/**
 * Estimates token count using the 4-characters-per-token heuristic
 * with word-boundary safety downstream.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Computes a deterministic 12-char SHA-256 prefix for idempotent document IDs.
 */
export function computeDocId(text: string, title: string, source: string): string {
  const normalized = `${title.trim()}::${source.trim()}::${text.trim()}`;
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 12);
}

function cleanHeadingTitle(rawHeading: string): string {
  return rawHeading.replace(/^#{1,3}\s+/, "").trim();
}

/**
 * Splits a single oversized piece recursively using:
 * double newlines -> single newlines -> sentence boundaries -> word boundaries.
 */
function recursiveSplitPiece(piece: string, maxTokens: number): string[] {
  const trimmed = piece.trim();
  if (!trimmed) return [];
  if (estimateTokens(trimmed) <= maxTokens) {
    return [trimmed];
  }

  const separators: RegExp[] = [
    /\n\n+/,
    /\n/,
    /(?<=[.!?])\s+/,
    /\s+/,
  ];

  for (const separator of separators) {
    const parts = trimmed
      .split(separator)
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length <= 1) continue;

    const joiner =
      separator.source === "\\n\\n+"
        ? "\n\n"
        : separator.source === "\\n"
          ? "\n"
          : " ";

    const merged: string[] = [];
    let buffer = "";

    for (const part of parts) {
      if (estimateTokens(part) > maxTokens) {
        if (buffer) {
          merged.push(buffer);
          buffer = "";
        }
        // Recurse further on oversized sub-part
        const subParts = recursiveSplitPiece(part, maxTokens);
        merged.push(...subParts);
        continue;
      }

      const candidate = buffer ? `${buffer}${joiner}${part}` : part;
      if (estimateTokens(candidate) <= maxTokens) {
        buffer = candidate;
      } else {
        if (buffer) merged.push(buffer);
        buffer = part;
      }
    }

    if (buffer) merged.push(buffer);
    if (merged.length > 0) return merged;
  }

  // Fallback: single unbroken token longer than maxTokens -> slice safely by chars
  const maxChars = Math.max(4, maxTokens * 4);
  const hardSlices: string[] = [];
  for (let i = 0; i < trimmed.length; i += maxChars) {
    hardSlices.push(trimmed.slice(i, i + maxChars));
  }
  return hardSlices;
}

/**
 * Splits markdown/plain text into heading-tagged sections, then recursively
 * subdivides any section exceeding maxTokens.
 */
function extractSegments(
  text: string,
  defaultSection: string,
  maxTokens: number
): TextSegment[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const rawSections: { section: string; content: string; startsSection: boolean }[] = [];

  let h1Section: string | null = null;
  let h2Section: string | null = null;
  let h3Section: string | null = null;
  let currentSection = defaultSection;
  let currentLines: string[] = [];
  let hasContent = false;

  const formatActiveSection = (): string => {
    if (h2Section && h3Section) return `${h2Section} — ${h3Section}`;
    if (h2Section) return h2Section;
    if (h1Section && h3Section) return `${h1Section} — ${h3Section}`;
    if (h3Section) return h3Section;
    if (h1Section) return h1Section;
    return defaultSection;
  };

  for (const line of lines) {
    const match = line.match(HEADING_REGEX);
    if (match) {
      const joined = currentLines.join("\n").trim();
      if (joined) {
        rawSections.push({
          section: currentSection,
          content: joined,
          startsSection: hasContent,
        });
      }
      const level = match[1].length;
      const headingTitle = cleanHeadingTitle(line);
      if (level === 1) {
        h1Section = headingTitle;
        h2Section = null;
        h3Section = null;
      } else if (level === 2) {
        h2Section = headingTitle;
        h3Section = null;
      } else {
        h3Section = headingTitle;
      }
      currentSection = formatActiveSection();
      currentLines = [line];
      hasContent = true;
    } else {
      currentLines.push(line);
    }
  }

  const remaining = currentLines.join("\n").trim();
  if (remaining) {
    rawSections.push({
      section: currentSection,
      content: remaining,
      startsSection: hasContent,
    });
  }

  const segments: TextSegment[] = [];
  for (const sec of rawSections) {
    const pieces = recursiveSplitPiece(sec.content, maxTokens);
    pieces.forEach((piece, idx) => {
      segments.push({
        text: piece,
        section: sec.section,
        startsSection: idx === 0 && sec.startsSection,
      });
    });
  }

  return segments;
}

/**
 * Extracts a word-boundary-safe overlap tail of up to targetTokens from a chunk.
 */
function takeWordBoundaryTail(text: string, targetTokens: number): string {
  if (targetTokens <= 0 || !text.trim()) return "";
  const targetChars = targetTokens * 4;
  if (text.length <= targetChars) return text.trim();

  const rawSlice = text.slice(text.length - targetChars);
  const firstWhitespace = rawSlice.search(/\s/);
  if (firstWhitespace === -1) {
    return rawSlice.trim();
  }
  const aligned = rawSlice.slice(firstWhitespace).trim();
  return aligned || rawSlice.trim();
}

/**
 * Splits input document text into token-aware, heading-preserving chunks with overlap.
 */
export function chunkDocument(
  rawText: string,
  options: ChunkOptions = {}
): DocumentChunk[] {
  const text = rawText.trim();
  if (!text) return [];

  const title = (options.title ?? "Untitled Document").trim() || "Untitled Document";
  const source = (options.source ?? "manual-paste").trim() || "manual-paste";
  const chunkSize = Math.max(32, Math.round(options.chunkSize ?? 900));
  const overlapRatio = Math.min(0.4, Math.max(0, options.overlapRatio ?? 0.15));
  const overlapTokens = Math.round(chunkSize * overlapRatio);
  const ingestedAt = options.ingestedAt ?? new Date().toISOString();
  const docId = computeDocId(text, title, source);

  const maxSegmentTokens = Math.max(32, chunkSize - overlapTokens);
  const segments = extractSegments(text, title, maxSegmentTokens);
  if (segments.length === 0) return [];

  const assembled: { text: string; section: string }[] = [];
  let currentParts: string[] = [];
  let currentSection = segments[0].section;
  let hasNewContent = false;

  const flushChunk = () => {
    const joined = currentParts.join("\n\n").trim();
    if (!joined) return "";
    assembled.push({ text: joined, section: currentSection });
    return joined;
  };

  for (const segment of segments) {
    const candidateParts = [...currentParts, segment.text];
    const candidateText = candidateParts.join("\n\n");

    if (
      hasNewContent &&
      estimateTokens(candidateText) > chunkSize
    ) {
      const flushed = flushChunk();
      const overlapTail = takeWordBoundaryTail(flushed, overlapTokens);
      currentParts = overlapTail ? [overlapTail] : [];
      hasNewContent = false;
      currentSection = segment.section;
    }

    if (!hasNewContent) {
      // Primary section comes from the newly added non-overlap content.
      currentSection = segment.section;
    } else if (segment.startsSection) {
      // Track the most recent Markdown heading encountered inside the chunk.
      currentSection = segment.section;
    }

    currentParts.push(segment.text);
    hasNewContent = true;
  }

  if (hasNewContent) {
    flushChunk();
  }

  return assembled.map((item, position) => ({
    id: `${docId}_chunk_${position}`,
    docId,
    title,
    source,
    section: item.section,
    position,
    tokenCount: estimateTokens(item.text),
    text: item.text,
    ingestedAt,
  }));
}
