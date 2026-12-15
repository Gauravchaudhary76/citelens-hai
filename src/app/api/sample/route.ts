import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { logEvent } from "@/lib/logger";
import { ingestDocumentPipeline } from "@/lib/rag/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const startMs = performance.now();

  try {
    let namespace: string | undefined;
    try {
      const body = (await req.json()) as { namespace?: string };
      if (body && typeof body.namespace === "string") {
        namespace = body.namespace;
      }
    } catch {
      // Allow empty POST body for 1-click sample ingestion
    }

    const samplePath = path.join(process.cwd(), "eval", "sample_doc.md");
    const text = await fs.readFile(samplePath, "utf-8");

    const result = await ingestDocumentPipeline({
      text,
      title: "Enterprise Human-Augmented AI (HAI) Operations & Governance Playbook (v2.4)",
      source: "eval/sample_doc.md",
      namespace,
    });

    logEvent({
      route: "/api/sample",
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
    return handleApiError(err, "/api/sample", startMs);
  }
}
