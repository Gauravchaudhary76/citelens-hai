import { Pinecone } from "@pinecone-database/pinecone";
import { getConfig } from "../config";
import {
  ChunkMetadata,
  DocumentChunk,
  NamespaceStatsResponse,
  RetrievedVectorCandidate,
} from "../types";
import { extractErrorStatus, RagServiceError } from "./errors";

const UPSERT_BATCH_SIZE = 50;

function getPineconeIndex(namespace?: string) {
  const config = getConfig({
    requirePinecone: true,
    requireCohere: false,
    requireGroq: false,
  });
  const pc = new Pinecone({ apiKey: config.pineconeApiKey });
  const targetNamespace = (namespace ?? config.defaultNamespace).trim() || "default";
  return {
    config,
    namespace: targetNamespace,
    index: pc.index<Record<string, string | number | boolean>>({
      name: config.pineconeIndexName,
      namespace: targetNamespace,
    }),
  };
}

function mapPineconeError(err: unknown, fallbackMessage: string): RagServiceError {
  if (err instanceof RagServiceError) return err;
  const status = extractErrorStatus(err);
  const message = err instanceof Error ? err.message : String(err);

  if (status === 429 || /rate limit|too many requests|429/i.test(message)) {
    return new RagServiceError({
      message:
        "Pinecone rate limit reached. Please wait a few seconds and retry.",
      statusCode: 429,
      errorCode: "PINECONE_RATE_LIMIT",
      provider: "pinecone",
    });
  }

  if (status === 404 || /not found|does not exist/i.test(message)) {
    return new RagServiceError({
      message:
        "Pinecone index was not found. Create serverless index 'citelens-mini-rag' (1024 dim, cosine) in your Pinecone console.",
      statusCode: 503,
      errorCode: "PINECONE_INDEX_NOT_FOUND",
      provider: "pinecone",
    });
  }

  return new RagServiceError({
    message: `${fallbackMessage}: ${message}`,
    statusCode: status && status >= 400 && status < 600 ? status : 502,
    errorCode: "PINECONE_ERROR",
    provider: "pinecone",
  });
}

export async function upsertChunksToPinecone(
  chunks: DocumentChunk[],
  embeddings: number[][],
  namespace?: string
): Promise<void> {
  if (chunks.length === 0) return;
  if (chunks.length !== embeddings.length) {
    throw new RagServiceError({
      message: "Mismatch between chunk count and embedding vector count.",
      statusCode: 500,
      errorCode: "EMBEDDING_COUNT_MISMATCH",
      provider: "pinecone",
    });
  }

  const { index, namespace: targetNamespace } = getPineconeIndex(namespace);

  try {
    for (let i = 0; i < chunks.length; i += UPSERT_BATCH_SIZE) {
      const batchChunks = chunks.slice(i, i + UPSERT_BATCH_SIZE);
      const records = batchChunks.map((chunk, offset) => {
        const vectorValues = embeddings[i + offset];
        const metadata: ChunkMetadata = {
          doc_id: chunk.docId,
          source: chunk.source,
          title: chunk.title,
          section: chunk.section,
          position: chunk.position,
          token_count: chunk.tokenCount,
          text: chunk.text,
          ingested_at: chunk.ingestedAt,
        };
        return {
          id: chunk.id,
          values: vectorValues,
          metadata: metadata as unknown as Record<string, string | number | boolean>,
        };
      });

      await index.upsert({ records, namespace: targetNamespace });
    }
  } catch (err) {
    throw mapPineconeError(err, "Failed to upsert vectors to Pinecone");
  }
}

export async function queryPineconeVectors(params: {
  queryEmbedding: number[];
  namespace?: string;
  topK?: number;
  excludedChunkIds?: string[];
}): Promise<{
  candidates: RetrievedVectorCandidate[];
  rawMatchCount: number;
  namespace: string;
}> {
  const { config, index, namespace } = getPineconeIndex(params.namespace);
  const excludedSet = new Set(params.excludedChunkIds ?? []);
  const desiredTopK = params.topK ?? config.vectorTopK;
  const fetchTopK = Math.min(50, desiredTopK + excludedSet.size);

  try {
    const response = await index.query({
      vector: params.queryEmbedding,
      topK: fetchTopK,
      includeValues: true,
      includeMetadata: true,
      namespace,
    });

    const matches = response.matches ?? [];
    const candidates: RetrievedVectorCandidate[] = [];

    matches.forEach((match, idx) => {
      if (excludedSet.has(match.id)) return;
      if (candidates.length >= desiredTopK) return;

      const meta = (match.metadata ?? {}) as unknown as Partial<ChunkMetadata>;
      candidates.push({
        id: match.id,
        vectorRank: idx + 1,
        vectorScore: Number((match.score ?? 0).toFixed(6)),
        values: match.values ?? [],
        metadata: {
          doc_id: String(meta.doc_id ?? "unknown"),
          source: String(meta.source ?? "unknown"),
          title: String(meta.title ?? "Untitled Document"),
          section: String(meta.section ?? "General"),
          position: Number(meta.position ?? 0),
          token_count: Number(meta.token_count ?? 0),
          text: String(meta.text ?? ""),
          ingested_at: String(meta.ingested_at ?? ""),
        },
      });
    });

    return {
      candidates,
      rawMatchCount: matches.length,
      namespace,
    };
  } catch (err) {
    throw mapPineconeError(err, "Failed to query Pinecone vectors");
  }
}

export async function getNamespaceStats(
  namespace?: string
): Promise<NamespaceStatsResponse> {
  const { config, index, namespace: targetNamespace } = getPineconeIndex(namespace);

  try {
    const stats = await index.describeIndexStats();
    const nsSummary = stats.namespaces?.[targetNamespace];
    return {
      namespace: targetNamespace,
      vectorCount: nsSummary?.recordCount ?? 0,
      totalVectorCount: stats.totalRecordCount ?? 0,
      dimension: stats.dimension ?? config.vectorDimension,
      indexName: config.pineconeIndexName,
    };
  } catch (err) {
    throw mapPineconeError(err, "Failed to fetch Pinecone index stats");
  }
}

export async function clearNamespace(
  namespace?: string
): Promise<NamespaceStatsResponse> {
  const { config, index, namespace: targetNamespace } = getPineconeIndex(namespace);

  try {
    const stats = await index.describeIndexStats();
    const count = stats.namespaces?.[targetNamespace]?.recordCount ?? 0;
    if (count > 0) {
      await index.deleteAll({ namespace: targetNamespace });
    }
    return {
      namespace: targetNamespace,
      vectorCount: 0,
      totalVectorCount: Math.max(0, (stats.totalRecordCount ?? 0) - count),
      dimension: stats.dimension ?? config.vectorDimension,
      indexName: config.pineconeIndexName,
    };
  } catch (err) {
    const status = extractErrorStatus(err);
    const msg = err instanceof Error ? err.message : String(err);
    // Pinecone serverless returns 404 when deleting an empty/uninitialized namespace
    if (status === 404 && /namespace/i.test(msg)) {
      return {
        namespace: targetNamespace,
        vectorCount: 0,
        totalVectorCount: 0,
        dimension: config.vectorDimension,
        indexName: config.pineconeIndexName,
      };
    }
    throw mapPineconeError(err, "Failed to clear Pinecone namespace");
  }
}
