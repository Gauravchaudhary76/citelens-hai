import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { getConfig } from "@/lib/config";
import { logEvent } from "@/lib/logger";
import { RagServiceError } from "@/lib/rag/errors";
import { ingestDocumentPipeline } from "@/lib/rag/pipeline";
import { IngestRequest } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const startMs = performance.now();

  try {
    const config = getConfig();
    const rawBody = await req.text();

    if (Buffer.byteLength(rawBody, "utf8") > config.maxPayloadBytes + 16 * 1024) {
      throw new RagServiceError({
        message: "Request payload exceeds the 200KB maximum document size limit.",
        statusCode: 413,
        errorCode: "PAYLOAD_TOO_LARGE",
        provider: "validation",
      });
    }

    const body = JSON.parse(rawBody) as Partial<IngestRequest>;
    if (!body || typeof body.text !== "string") {
      throw new RagServiceError({
        message: "Request body must include a string 'text' field.",
        statusCode: 400,
        errorCode: "INVALID_REQUEST",
        provider: "validation",
      });
    }

    const result = await ingestDocumentPipeline({
      text: body.text,
      title: body.title,
      source: body.source,
      namespace: body.namespace,
      chunkSize: body.chunkSize,
      overlapRatio: body.overlapRatio,
    });

    logEvent({
      route: "/api/ingest",
      stage: "complete",
      durationMs: result.timingsMs.total,
      status: "ok",
      meta: {
        chunksCreated: result.chunksCreated,
        avgTokens: result.avgTokens,
        namespace: result.namespace,
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err, "/api/ingest", startMs);
  }
}
