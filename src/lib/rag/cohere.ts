import { CohereClientV2 } from "cohere-ai";
import { getConfig } from "../config";
import { MmrSelectedCandidate, RerankedCitation } from "../types";
import { extractErrorStatus, RagServiceError } from "./errors";

const EMBED_BATCH_SIZE = 96;

function getCohereClient() {
  const config = getConfig({
    requirePinecone: false,
    requireCohere: true,
    requireGroq: false,
  });
  return {
    config,
    client: new CohereClientV2({ token: config.cohereApiKey }),
  };
}

function mapCohereError(err: unknown, fallbackMessage: string): RagServiceError {
  if (err instanceof RagServiceError) return err;
  const status = extractErrorStatus(err);
  const message = err instanceof Error ? err.message : String(err);

  if (status === 429 || /rate limit|too many requests|429/i.test(message)) {
    return new RagServiceError({
      message:
        "Cohere API rate limit (429) reached. Please wait briefly and retry.",
      statusCode: 429,
      errorCode: "COHERE_RATE_LIMIT",
      provider: "cohere",
    });
  }

  return new RagServiceError({
    message: `${fallbackMessage}: ${message}`,
    statusCode: status && status >= 400 && status < 600 ? status : 502,
    errorCode: "COHERE_ERROR",
    provider: "cohere",
  });
}

export async function embedTexts(
  texts: string[],
  inputType: "search_document" | "search_query"
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const { config, client } = getCohereClient();

  try {
    const vectors: number[][] = [];

    for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
      const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
      const response = await client.embed({
        model: config.cohereEmbedModel,
        texts: batch,
        inputType,
        outputDimension: config.vectorDimension,
        embeddingTypes: ["float"],
      });

      const floatVectors = response.embeddings?.float;
      if (!floatVectors || floatVectors.length !== batch.length) {
        throw new RagServiceError({
          message: "Cohere embed response missing expected float embeddings.",
          statusCode: 502,
          errorCode: "COHERE_EMPTY_EMBEDDINGS",
          provider: "cohere",
        });
      }
      vectors.push(...floatVectors);
    }

    return vectors;
  } catch (err) {
    throw mapCohereError(err, "Cohere embedding failed");
  }
}

export async function rerankCandidates(
  query: string,
  candidates: MmrSelectedCandidate[]
): Promise<RerankedCitation[]> {
  if (candidates.length === 0) return [];
  const { config, client } = getCohereClient();

  const documents = candidates.map(
    (c) =>
      `Title: ${c.metadata.title}\nSection: ${c.metadata.section}\n\n${c.metadata.text}`
  );

  try {
    const response = await client.rerank({
      model: config.cohereRerankModel,
      query,
      documents,
      topN: Math.min(config.rerankTopN, candidates.length),
    });

    const results = response.results ?? [];
    return results.map((res, idx) => {
      const candidate = candidates[res.index];
      const rerankRank = idx + 1;
      const rerankScore = Number(res.relevanceScore.toFixed(6));
      return {
        id: candidate.id,
        index: rerankRank,
        title: candidate.metadata.title,
        source: candidate.metadata.source,
        section: candidate.metadata.section,
        position: candidate.metadata.position,
        text: candidate.metadata.text,
        vectorRank: candidate.vectorRank,
        vectorScore: candidate.vectorScore,
        mmrRank: candidate.mmrRank,
        rerankRank,
        rerankScore,
        rankShift: candidate.vectorRank - rerankRank,
      };
    });
  } catch (err) {
    throw mapCohereError(err, "Cohere reranking failed");
  }
}
