import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { ConfigError, getConfig } from "@/lib/config";
import { logEvent } from "@/lib/logger";
import { clearNamespace, getNamespaceStats } from "@/lib/rag/pinecone";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const startMs = performance.now();
  const namespace = req.nextUrl.searchParams.get("namespace") ?? undefined;

  try {
    const stats = await getNamespaceStats(namespace);
    logEvent({
      route: "/api/documents",
      stage: "stats",
      durationMs: performance.now() - startMs,
      status: "ok",
      meta: {
        namespace: stats.namespace,
        vectorCount: stats.vectorCount,
      },
    });

    return NextResponse.json({ configured: true, ...stats }, { status: 200 });
  } catch (err) {
    if (err instanceof ConfigError) {
      const fallbackConfig = getConfig({
        requirePinecone: false,
        requireCohere: false,
        requireGroq: false,
      });
      return NextResponse.json(
        {
          configured: false,
          missingVars: err.missingVars,
          namespace: namespace ?? fallbackConfig.defaultNamespace,
          vectorCount: 0,
          totalVectorCount: 0,
          dimension: fallbackConfig.vectorDimension,
          indexName: fallbackConfig.pineconeIndexName,
        },
        { status: 200 }
      );
    }
    return handleApiError(err, "/api/documents", startMs);
  }
}

export async function DELETE(req: NextRequest) {
  const startMs = performance.now();
  const namespace = req.nextUrl.searchParams.get("namespace") ?? undefined;

  try {
    const stats = await clearNamespace(namespace);
    logEvent({
      route: "/api/documents",
      stage: "clear",
      durationMs: performance.now() - startMs,
      status: "ok",
      meta: {
        namespace: stats.namespace,
        vectorCount: stats.vectorCount,
      },
    });

    return NextResponse.json({ cleared: true, ...stats }, { status: 200 });
  } catch (err) {
    return handleApiError(err, "/api/documents", startMs);
  }
}
