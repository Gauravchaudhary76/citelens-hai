import { describe, expect, it } from "vitest";
import { cosineSimilarity, selectMmrCandidates } from "../src/lib/rag/mmr";
import { RetrievedVectorCandidate } from "../src/lib/types";

function makeCandidate(
  id: string,
  vectorRank: number,
  vectorScore: number,
  values: number[],
  section = "Section"
): RetrievedVectorCandidate {
  return {
    id,
    vectorRank,
    vectorScore,
    values,
    metadata: {
      doc_id: "doc123456789",
      source: "test.md",
      title: "Test Doc",
      section,
      position: vectorRank - 1,
      token_count: 100,
      text: `Sample text for ${id}`,
      ingested_at: "2026-01-01T00:00:00.000Z",
    },
  };
}

describe("mmr", () => {
  it("computes cosine similarity accurately for edge and unit vectors", () => {
    expect(cosineSimilarity([1, 0, 0], [1, 0, 0])).toBeCloseTo(1, 6);
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBeCloseTo(0, 6);
    expect(cosineSimilarity([1, 0, 0], [-1, 0, 0])).toBeCloseTo(-1, 6);
    expect(cosineSimilarity([], [])).toBe(0);
    expect(cosineSimilarity([1, 0], [1, 0, 0])).toBe(0);
  });

  it("penalizes near-duplicate vectors and promotes diverse relevant candidates", () => {
    const query = [1, 0, 0];

    const candidates: RetrievedVectorCandidate[] = [
      // Top vector match
      makeCandidate("c_top", 1, 0.99, [0.99, 0.14, 0]),
      // Near-duplicate of c_top (almost identical direction, slightly lower query sim)
      makeCandidate("c_dup", 2, 0.985, [0.985, 0.17, 0]),
      // Orthogonal-ish second axis that still matches query well
      makeCandidate("c_diverse", 3, 0.85, [0.85, -0.52, 0]),
    ];

    // With lambda=0.5, redundancy penalty on c_dup should let c_diverse win rank 2
    const selected = selectMmrCandidates(query, candidates, {
      lambda: 0.5,
      k: 3,
    });

    expect(selected.map((s) => s.id)).toEqual(["c_top", "c_diverse", "c_dup"]);
    expect(selected[0].mmrRank).toBe(1);
    expect(selected[1].mmrRank).toBe(2);
    expect(selected[1].vectorRank).toBe(3);
    expect(selected[1].vectorScore).toBe(0.85);
    expect(selected[0].mmrScore).toBeGreaterThanOrEqual(selected[1].mmrScore);
  });

  it("respects k limit and preserves original vectorRank and vectorScore", () => {
    const query = [1, 0, 0];
    const candidates: RetrievedVectorCandidate[] = [
      makeCandidate("a", 1, 0.95, [0.95, 0.31, 0]),
      makeCandidate("b", 2, 0.88, [0.88, -0.47, 0]),
      makeCandidate("c", 3, 0.72, [0.72, 0, 0.69]),
    ];

    const selected = selectMmrCandidates(query, candidates, {
      lambda: 0.7,
      k: 2,
    });

    expect(selected).toHaveLength(2);
    expect(selected[0].vectorRank).toBe(1);
    expect(selected[0].vectorScore).toBe(0.95);
    expect(selectMmrCandidates(query, [])).toEqual([]);
  });
});
