import { MmrSelectedCandidate, RetrievedVectorCandidate } from "../types";

/**
 * Computes cosine similarity between two equal-length numeric vectors.
 * Returns 0 if either vector has zero magnitude or lengths do not match.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}

/**
 * Selects up to `k` diverse candidates using Maximal Marginal Relevance (MMR):
 *   MMR(d) = lambda * cos(query, d) - (1 - lambda) * max_{s in Selected} cos(d, s)
 */
export function selectMmrCandidates(
  queryEmbedding: number[],
  candidates: RetrievedVectorCandidate[],
  options?: { lambda?: number; k?: number }
): MmrSelectedCandidate[] {
  if (candidates.length === 0) return [];

  const lambda = Math.min(1, Math.max(0, options?.lambda ?? 0.7));
  const targetK = Math.min(candidates.length, Math.max(1, options?.k ?? 10));

  const remaining = candidates.map((candidate) => ({
    candidate,
    querySim:
      candidate.values.length === queryEmbedding.length && queryEmbedding.length > 0
        ? cosineSimilarity(queryEmbedding, candidate.values)
        : candidate.vectorScore,
  }));

  const selected: {
    candidate: RetrievedVectorCandidate;
    mmrScore: number;
  }[] = [];

  while (selected.length < targetK && remaining.length > 0) {
    let bestIdx = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const item = remaining[i];

      let maxRedundancy = 0;
      if (selected.length > 0) {
        maxRedundancy = -Infinity;
        for (const chosen of selected) {
          const sim = cosineSimilarity(
            item.candidate.values,
            chosen.candidate.values
          );
          if (sim > maxRedundancy) {
            maxRedundancy = sim;
          }
        }
      }

      const mmrScore =
        selected.length === 0
          ? item.querySim
          : lambda * item.querySim - (1 - lambda) * maxRedundancy;

      if (mmrScore > bestScore) {
        bestScore = mmrScore;
        bestIdx = i;
      }
    }

    const [winner] = remaining.splice(bestIdx, 1);
    selected.push({
      candidate: winner.candidate,
      mmrScore: bestScore,
    });
  }

  return selected.map((entry, idx) => ({
    id: entry.candidate.id,
    vectorRank: entry.candidate.vectorRank,
    vectorScore: entry.candidate.vectorScore,
    mmrRank: idx + 1,
    mmrScore: Number(entry.mmrScore.toFixed(6)),
    metadata: entry.candidate.metadata,
  }));
}
