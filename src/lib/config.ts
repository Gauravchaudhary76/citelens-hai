export interface AppConfig {
  pineconeApiKey: string;
  pineconeIndexName: string;
  cohereApiKey: string;
  cohereEmbedModel: string;
  cohereRerankModel: string;
  groqApiKey: string;
  groqModel: string;
  rerankThreshold: number;
  defaultNamespace: string;
  chunkSize: number;
  overlapRatio: number;
  vectorDimension: number;
  vectorTopK: number;
  mmrLambda: number;
  mmrSelectK: number;
  rerankTopN: number;
  maxPayloadBytes: number;
}

export class ConfigError extends Error {
  public readonly missingVars: string[];

  constructor(missingVars: string[]) {
    super(
      `Missing required environment variable(s): ${missingVars.join(", ")}. Please configure them in .env.local.`
    );
    this.name = "ConfigError";
    this.missingVars = missingVars;
  }
}

function parseNumberEnv(
  raw: string | undefined,
  fallback: number,
  min?: number,
  max?: number
): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  if (min !== undefined && parsed < min) return min;
  if (max !== undefined && parsed > max) return max;
  return parsed;
}

export function getConfig(options?: {
  requirePinecone?: boolean;
  requireCohere?: boolean;
  requireGroq?: boolean;
}): AppConfig {
  const requirePinecone = options?.requirePinecone ?? true;
  const requireCohere = options?.requireCohere ?? true;
  const requireGroq = options?.requireGroq ?? true;

  const pineconeApiKey = (process.env.PINECONE_API_KEY ?? "").trim();
  const cohereApiKey = (process.env.COHERE_API_KEY ?? "").trim();
  const groqApiKey = (process.env.GROQ_API_KEY ?? "").trim();

  const missing: string[] = [];
  if (requirePinecone && !pineconeApiKey) missing.push("PINECONE_API_KEY");
  if (requireCohere && !cohereApiKey) missing.push("COHERE_API_KEY");
  if (requireGroq && !groqApiKey) missing.push("GROQ_API_KEY");

  if (missing.length > 0) {
    throw new ConfigError(missing);
  }

  return {
    pineconeApiKey,
    pineconeIndexName:
      (process.env.PINECONE_INDEX_NAME ?? "citelens-mini-rag").trim() ||
      "citelens-mini-rag",
    cohereApiKey,
    cohereEmbedModel:
      (process.env.COHERE_EMBED_MODEL ?? "embed-v5.0-fast").trim() ||
      "embed-v5.0-fast",
    cohereRerankModel:
      (process.env.COHERE_RERANK_MODEL ?? "rerank-v5.0-fast").trim() ||
      "rerank-v5.0-fast",
    groqApiKey,
    groqModel:
      (process.env.GROQ_MODEL ?? "openai/gpt-oss-120b").trim() ||
      "openai/gpt-oss-120b",
    rerankThreshold: parseNumberEnv(process.env.RERANK_THRESHOLD, 0.25, 0, 1),
    defaultNamespace:
      (process.env.PINECONE_NAMESPACE ?? "default").trim() || "default",
    chunkSize: parseNumberEnv(process.env.CHUNK_SIZE, 900, 800, 1200),
    overlapRatio: parseNumberEnv(process.env.CHUNK_OVERLAP_RATIO, 0.15, 0, 0.4),
    vectorDimension: 1024,
    vectorTopK: 20,
    mmrLambda: 0.7,
    mmrSelectK: 10,
    rerankTopN: 5,
    maxPayloadBytes: 200 * 1024,
  };
}
