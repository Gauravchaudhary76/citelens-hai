import { TokenUsageMetrics } from "./types";

/**
 * Published / heuristic rate schedule (USD) for rough client-side transparency.
 * These are estimation constants, not billing ledger figures.
 */
const GROQ_INPUT_PER_1M_USD = 0.15;
const GROQ_OUTPUT_PER_1M_USD = 0.6;
const COHERE_EMBED_PER_1M_TOKENS_USD = 0.12;
const COHERE_RERANK_PER_1K_SEARCHES_USD = 2.0;

export function estimateQueryCost(params: {
  promptTokens: number;
  completionTokens: number;
  queryTokens?: number;
}): TokenUsageMetrics {
  const promptTokens = Math.max(0, Math.round(params.promptTokens));
  const completionTokens = Math.max(0, Math.round(params.completionTokens));
  const totalTokens = promptTokens + completionTokens;
  const queryTokens = Math.max(0, Math.round(params.queryTokens ?? 0));

  const llmCost =
    (promptTokens / 1_000_000) * GROQ_INPUT_PER_1M_USD +
    (completionTokens / 1_000_000) * GROQ_OUTPUT_PER_1M_USD;
  const embedCost = (queryTokens / 1_000_000) * COHERE_EMBED_PER_1M_TOKENS_USD;
  const rerankCost = COHERE_RERANK_PER_1K_SEARCHES_USD / 1000;

  const estimatedCostUsd = Number(
    (llmCost + embedCost + rerankCost).toFixed(6)
  );

  return {
    promptTokens,
    completionTokens,
    totalTokens,
    estimatedCostUsd,
  };
}
