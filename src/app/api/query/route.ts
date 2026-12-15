import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { logEvent } from "@/lib/logger";
import { RagServiceError } from "@/lib/rag/errors";
import { queryRagPipeline } from "@/lib/rag/pipeline";
import { QueryRequest } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const startMs = performance.now();

  try {
    const body = (await req.json()) as Partial<QueryRequest>;
    if (!body || typeof body.query !== "string") {
      throw new RagServiceError({
        message: "Request body must include a string 'query' field.",
        statusCode: 400,
        errorCode: "INVALID_REQUEST",
        provider: "validation",
      });
    }

    const result = await queryRagPipeline({
      query: body.query,
      namespace: body.namespace,
      excludedChunkIds: body.excludedChunkIds,
    });

    logEvent({
      route: "/api/query",
      stage: "complete",
      durationMs: result.metrics.timingsMs.total,
      status: result.answered ? "ok" : "refusal",
      meta: {
        answered: result.answered,
        confidence: result.confidence,
        citations: result.citations.length,
        excludedCount: result.pipelineTrace.excludedCount,
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err, "/api/query", startMs);
  }
}
