import { NextResponse } from "next/server";
import { ConfigError } from "./config";
import { logEvent } from "./logger";
import { RagServiceError } from "./rag/errors";

export function handleApiError(
  err: unknown,
  route: string,
  startMs: number
): NextResponse {
  const durationMs = Math.round(performance.now() - startMs);

  if (err instanceof ConfigError) {
    logEvent({
      route,
      stage: "config",
      durationMs,
      status: "error",
      errorCode: "MISSING_ENV_VARS",
      meta: { missingCount: err.missingVars.length },
    });
    return NextResponse.json(
      {
        error: err.message,
        errorCode: "MISSING_ENV_VARS",
        missingVars: err.missingVars,
      },
      { status: 500 }
    );
  }

  if (err instanceof RagServiceError) {
    const status = err.statusCode === 429 ? "rate_limited" : "error";
    logEvent({
      route,
      stage: err.provider,
      durationMs,
      status,
      errorCode: err.errorCode,
    });
    return NextResponse.json(
      {
        error: err.message,
        errorCode: err.errorCode,
        provider: err.provider,
      },
      {
        status: err.statusCode,
        ...(err.statusCode === 429 ? { headers: { "Retry-After": "5" } } : {}),
      }
    );
  }

  const safeMessage =
    err instanceof SyntaxError
      ? "Invalid JSON request body."
      : "An unexpected server error occurred while processing the request.";

  logEvent({
    route,
    stage: "unhandled",
    durationMs,
    status: "error",
    errorCode: err instanceof SyntaxError ? "INVALID_JSON" : "INTERNAL_ERROR",
  });

  return NextResponse.json(
    {
      error: safeMessage,
      errorCode: err instanceof SyntaxError ? "INVALID_JSON" : "INTERNAL_ERROR",
    },
    { status: err instanceof SyntaxError ? 400 : 500 }
  );
}
