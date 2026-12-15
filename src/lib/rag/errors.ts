export class RagServiceError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly provider: "config" | "pinecone" | "cohere" | "groq" | "validation";

  constructor(params: {
    message: string;
    statusCode: number;
    errorCode: string;
    provider: "config" | "pinecone" | "cohere" | "groq" | "validation";
  }) {
    super(params.message);
    this.name = "RagServiceError";
    this.statusCode = params.statusCode;
    this.errorCode = params.errorCode;
    this.provider = params.provider;
  }
}

export function extractErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const record = err as Record<string, unknown>;
  if (typeof record.statusCode === "number") return record.statusCode;
  if (typeof record.status === "number") return record.status;
  if (
    record.cause &&
    typeof record.cause === "object" &&
    typeof (record.cause as Record<string, unknown>).status === "number"
  ) {
    return (record.cause as Record<string, unknown>).status as number;
  }
  return undefined;
}
