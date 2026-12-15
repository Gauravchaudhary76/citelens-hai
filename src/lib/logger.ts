export type LogStatus = "ok" | "error" | "refusal" | "rate_limited";

export interface StructuredLogEntry {
  timestamp: string;
  route: string;
  stage: string;
  durationMs: number;
  status: LogStatus;
  errorCode?: string;
  meta?: Record<string, string | number | boolean>;
}

const SECRET_KEY_PATTERN = /(api[-_]?key|secret|token|authorization|password)/i;

function sanitizeMeta(
  meta?: Record<string, string | number | boolean>
): Record<string, string | number | boolean> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SECRET_KEY_PATTERN.test(key)) {
      clean[key] = "[REDACTED]";
      continue;
    }
    if (typeof value === "string" && value.length > 160) {
      clean[key] = `${value.slice(0, 160)}...`;
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

export function logEvent(entry: Omit<StructuredLogEntry, "timestamp">): void {
  const payload: StructuredLogEntry = {
    timestamp: new Date().toISOString(),
    route: entry.route,
    stage: entry.stage,
    durationMs: Math.round(entry.durationMs),
    status: entry.status,
    ...(entry.errorCode ? { errorCode: entry.errorCode } : {}),
    ...(entry.meta ? { meta: sanitizeMeta(entry.meta) } : {}),
  };

  const serialized = JSON.stringify(payload);
  if (entry.status === "error") {
    console.error(serialized);
  } else {
    console.info(serialized);
  }
}
