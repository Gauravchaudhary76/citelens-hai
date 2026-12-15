import { getConfig } from "../config";
import { estimateQueryCost } from "../pricing";
import {
  IngestRequest,
  IngestResponse,
  PipelineTraceRow,
  QueryRequest,
  QueryResponse,
} from "../types";
import { chunkDocument, estimateTokens } from "./chunker";
import { embedTexts, rerankCandidates } from "./cohere";
import { RagServiceError } from "./errors";
import { generateGroundedAnswer } from "./groq";
import { selectMmrCandidates } from "./mmr";
import {
  getNamespaceStats,
  queryPineconeVectors,
  upsertChunksToPinecone,
} from "./pinecone";

export async function ingestDocumentPipeline(
  input: IngestRequest
): Promise<IngestResponse> {
  const totalStart = performance.now();
  const config = getConfig();

  const text = (input.text ?? "").trim();
  if (!text) {
    throw new RagServiceError({
      message: "Document text cannot be empty.",
      statusCode: 400,
      errorCode: "EMPTY_DOCUMENT",
      provider: "validation",
    });
  }

  if (Buffer.byteLength(text, "utf8") > config.maxPayloadBytes) {
    throw new RagServiceError({
      message: "Payload exceeds the 200KB maximum document size limit.",
      statusCode: 413,
      errorCode: "PAYLOAD_TOO_LARGE",
      provider: "validation",
    });
  }

  const title =
    (input.title ?? "").trim() || "Untitled Knowledge Document";
  const source = (input.source ?? "").trim() || "manual-paste";
  const namespace =
    (input.namespace ?? config.defaultNamespace).trim() || "default";

  const requestedChunkSize =
    typeof input.chunkSize === "number" && Number.isFinite(input.chunkSize)
      ? Math.min(1200, Math.max(800, Math.round(input.chunkSize)))
      : config.chunkSize;
  const requestedOverlapRatio =
    typeof input.overlapRatio === "number" && Number.isFinite(input.overlapRatio)
      ? Math.min(0.4, Math.max(0, input.overlapRatio))
      : config.overlapRatio;

  const chunkStart = performance.now();
  const chunks = chunkDocument(text, {
    title,
    source,
    chunkSize: requestedChunkSize,
    overlapRatio: requestedOverlapRatio,
  });
  const chunkMs = Math.round(performance.now() - chunkStart);

  if (chunks.length === 0) {
    throw new RagServiceError({
      message: "Document produced zero chunks after text normalization.",
      statusCode: 400,
      errorCode: "ZERO_CHUNKS",
      provider: "validation",
    });
  }

  const embedStart = performance.now();
  const embeddings = await embedTexts(
    chunks.map((c) => c.text),
    "search_document"
  );
  const embedMs = Math.round(performance.now() - embedStart);

  const upsertStart = performance.now();
  await upsertChunksToPinecone(chunks, embeddings, namespace);
  const upsertMs = Math.round(performance.now() - upsertStart);

  const totalTokens = chunks.reduce((sum, c) => sum + c.tokenCount, 0);
  const avgTokens = Math.round(totalTokens / chunks.length);
  const totalMs = Math.round(performance.now() - totalStart);

  return {
    docId: chunks[0].docId,
    title,
    source,
    namespace,
    chunksCreated: chunks.length,
    avgTokens,
    overlapPercent: Math.round(requestedOverlapRatio * 100),
    timingsMs: {
      chunk: chunkMs,
      embed: embedMs,
      upsert: upsertMs,
      total: totalMs,
    },
  };
}

export async function queryRagPipeline(
  input: QueryRequest
): Promise<QueryResponse> {
  const totalStart = performance.now();
  const config = getConfig();

  const query = (input.query ?? "").trim();
  if (!query) {
    throw new RagServiceError({
      message: "Query text cannot be empty.",
      statusCode: 400,
      errorCode: "EMPTY_QUERY",
      provider: "validation",
    });
  }

  if (Buffer.byteLength(query, "utf8") > 8 * 1024) {
    throw new RagServiceError({
      message: "Query exceeds maximum allowed length (8KB).",
      statusCode: 413,
      errorCode: "QUERY_TOO_LARGE",
      provider: "validation",
    });
  }

  const namespace =
    (input.namespace ?? config.defaultNamespace).trim() || "default";
  const excludedChunkIds = Array.isArray(input.excludedChunkIds)
    ? input.excludedChunkIds.filter((id) => typeof id === "string" && id.trim())
    : [];

  // 1. Embed query
  const embedStart = performance.now();
  const [queryEmbedding] = await embedTexts([query], "search_query");
  const embedMs = Math.round(performance.now() - embedStart);

  // 2. Vector retrieve + MMR
  const retrieveMmrStart = performance.now();
  const { candidates, rawMatchCount } = await queryPineconeVectors({
    queryEmbedding,
    namespace,
    topK: config.vectorTopK,
    excludedChunkIds,
  });

  if (candidates.length === 0) {
    const retrieveMmrMs = Math.round(performance.now() - retrieveMmrStart);
    const stats = await getNamespaceStats(namespace);
    const isEmpty = stats.vectorCount === 0 && rawMatchCount === 0;
    const totalMs = Math.round(performance.now() - totalStart);

    return {
      answer: isEmpty
        ? "The vector index is currently empty. Paste text, upload a document, or click \"Load Sample Playbook\" in the header to index documents first."
        : "All retrieved candidate chunks were excluded by your Human-in-the-Loop filter. Re-enable at least one source chunk to generate a grounded answer.",
      answered: false,
      confidence: "Insufficient Evidence",
      citations: [],
      pipelineTrace: {
        vectorRetrieved: rawMatchCount,
        mmrSelected: 0,
        reranked: 0,
        excludedCount: excludedChunkIds.length,
        rows: [],
      },
      metrics: {
        timingsMs: {
          embed: embedMs,
          retrieveMmr: retrieveMmrMs,
          rerank: 0,
          llm: 0,
          total: totalMs,
        },
        usage: estimateQueryCost({
          promptTokens: 0,
          completionTokens: 0,
          queryTokens: estimateTokens(query),
        }),
      },
      emptyIndex: isEmpty,
    };
  }

  const mmrCandidates = selectMmrCandidates(queryEmbedding, candidates, {
    lambda: config.mmrLambda,
    k: config.mmrSelectK,
  });
  const retrieveMmrMs = Math.round(performance.now() - retrieveMmrStart);

  // 3. Cohere Rerank
  const rerankStart = performance.now();
  const citations = await rerankCandidates(query, mmrCandidates);
  const rerankMs = Math.round(performance.now() - rerankStart);

  const rerankedById = new Map(citations.map((c) => [c.id, c]));
  const traceRows: PipelineTraceRow[] = mmrCandidates.map((mmr) => {
    const reranked = rerankedById.get(mmr.id);
    return {
      id: mmr.id,
      title: mmr.metadata.title,
      section: mmr.metadata.section,
      position: mmr.metadata.position,
      vectorRank: mmr.vectorRank,
      vectorScore: mmr.vectorScore,
      mmrRank: mmr.mmrRank,
      mmrScore: mmr.mmrScore,
      rerankRank: reranked ? reranked.rerankRank : null,
      rerankScore: reranked ? reranked.rerankScore : null,
      rankShift: reranked ? reranked.rankShift : null,
      selectedForContext: Boolean(reranked),
    };
  });

  // 4. Graceful No-Answer Guardrail
  const topRerankScore = citations[0]?.rerankScore ?? 0;
  if (topRerankScore < config.rerankThreshold) {
    const totalMs = Math.round(performance.now() - totalStart);
    return {
      answer: `Insufficient verified evidence in the indexed knowledge base to answer this question safely. Top rerank relevance score (${topRerankScore.toFixed(2)}) fell below the ${config.rerankThreshold.toFixed(2)} evidence threshold, so LLM generation was skipped to prevent hallucination.`,
      answered: false,
      confidence: "Insufficient Evidence",
      citations,
      pipelineTrace: {
        vectorRetrieved: candidates.length,
        mmrSelected: mmrCandidates.length,
        reranked: citations.length,
        excludedCount: excludedChunkIds.length,
        rows: traceRows,
      },
      metrics: {
        timingsMs: {
          embed: embedMs,
          retrieveMmr: retrieveMmrMs,
          rerank: rerankMs,
          llm: 0,
          total: totalMs,
        },
        usage: estimateQueryCost({
          promptTokens: 0,
          completionTokens: 0,
          queryTokens: estimateTokens(query),
        }),
      },
    };
  }

  // 5. Grounded LLM generation via Groq
  const llmStart = performance.now();
  const llmResult = await generateGroundedAnswer(query, citations);
  const llmMs = Math.round(performance.now() - llmStart);
  const totalMs = Math.round(performance.now() - totalStart);

  return {
    answer: llmResult.answer,
    answered: llmResult.answered,
    confidence: llmResult.confidence,
    citations,
    pipelineTrace: {
      vectorRetrieved: candidates.length,
      mmrSelected: mmrCandidates.length,
      reranked: citations.length,
      excludedCount: excludedChunkIds.length,
      rows: traceRows,
    },
    metrics: {
      timingsMs: {
        embed: embedMs,
        retrieveMmr: retrieveMmrMs,
        rerank: rerankMs,
        llm: llmMs,
        total: totalMs,
      },
      usage: estimateQueryCost({
        promptTokens: llmResult.promptTokens,
        completionTokens: llmResult.completionTokens,
        queryTokens: estimateTokens(query),
      }),
    },
  };
}
