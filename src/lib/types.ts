export type ConfidenceLevel =
  | "High"
  | "Medium"
  | "Low"
  | "Insufficient Evidence";

export interface ChunkMetadata {
  doc_id: string;
  source: string;
  title: string;
  section: string;
  position: number;
  token_count: number;
  text: string;
  ingested_at: string;
}

export interface DocumentChunk {
  id: string;
  docId: string;
  title: string;
  source: string;
  section: string;
  position: number;
  tokenCount: number;
  text: string;
  ingestedAt: string;
}

export interface IngestRequest {
  text: string;
  title?: string;
  source?: string;
  namespace?: string;
  chunkSize?: number;
  overlapRatio?: number;
}

export interface IngestTimingsMs {
  chunk: number;
  embed: number;
  upsert: number;
  total: number;
}

export interface IngestResponse {
  docId: string;
  title: string;
  source: string;
  namespace: string;
  chunksCreated: number;
  avgTokens: number;
  overlapPercent: number;
  timingsMs: IngestTimingsMs;
}

export interface RetrievedVectorCandidate {
  id: string;
  vectorRank: number;
  vectorScore: number;
  values: number[];
  metadata: ChunkMetadata;
}

export interface MmrSelectedCandidate {
  id: string;
  vectorRank: number;
  vectorScore: number;
  mmrRank: number;
  mmrScore: number;
  metadata: ChunkMetadata;
}

export interface RerankedCitation {
  id: string;
  index: number;
  title: string;
  source: string;
  section: string;
  position: number;
  text: string;
  vectorRank: number;
  vectorScore: number;
  mmrRank: number;
  rerankRank: number;
  rerankScore: number;
  rankShift: number;
}

export interface PipelineTraceRow {
  id: string;
  title: string;
  section: string;
  position: number;
  vectorRank: number;
  vectorScore: number;
  mmrRank: number;
  mmrScore: number;
  rerankRank: number | null;
  rerankScore: number | null;
  rankShift: number | null;
  selectedForContext: boolean;
}

export interface QueryTimingsMs {
  embed: number;
  retrieveMmr: number;
  rerank: number;
  llm: number;
  total: number;
}

export interface TokenUsageMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface QueryRequest {
  query: string;
  namespace?: string;
  excludedChunkIds?: string[];
}

export interface QueryResponse {
  answer: string;
  answered: boolean;
  confidence: ConfidenceLevel;
  citations: RerankedCitation[];
  pipelineTrace: {
    vectorRetrieved: number;
    mmrSelected: number;
    reranked: number;
    excludedCount: number;
    rows: PipelineTraceRow[];
  };
  metrics: {
    timingsMs: QueryTimingsMs;
    usage: TokenUsageMetrics;
  };
  emptyIndex?: boolean;
}

export interface NamespaceStatsResponse {
  namespace: string;
  vectorCount: number;
  totalVectorCount: number;
  dimension: number;
  indexName: string;
}
