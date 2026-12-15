import Groq from "groq-sdk";
import { getConfig } from "../config";
import { ConfidenceLevel, RerankedCitation } from "../types";
import { extractErrorStatus, RagServiceError } from "./errors";

export interface GroundedLlmResult {
  answer: string;
  answered: boolean;
  confidence: ConfidenceLevel;
  promptTokens: number;
  completionTokens: number;
}

const SYSTEM_PROMPT = `You are CiteLens HAI, an enterprise Human-Augmented AI assistant operating under strict factual grounding.
Rules you MUST follow:
1. Answer strictly and exclusively from the numbered context snippets [1]..[N] provided by the user.
2. Cite every factual claim inline using standard ASCII square brackets like [1] or [1][3] (never use 【1】 or grouped [1, 2]) matching the snippet numbers.
3. Never invent numbers, dates, policies, thresholds, or outside knowledge not explicitly present in the snippets.
4. Preserve exact policy terminology, numbers, and governing certifications/controls (such as ISO 27001, SOC 2, or SLA targets) from the supporting section using standard ASCII spaces and hyphens.
5. If the snippets do not contain enough evidence to answer the question, reply starting with exact prefix "NO_ANSWER:" followed by a single concise sentence explaining what information is missing from the provided context.`;

function normalizeLlmOutput(text: string): string {
  return text
    .replace(/[\u00A0\u202F\u2007]/g, " ")
    .replace(/[\u2010\u2011]/g, "-")
    .replace(/(\d)\s+%/g, "$1%")
    .replace(/【(\d+)】/g, "[$1]")
    .replace(/\[(\d+(?:\s*,\s*\d+)+)\]/g, (_match, group: string) =>
      group
        .split(",")
        .map((n) => `[${n.trim()}]`)
        .join("")
    );
}

function deriveConfidence(topRerankScore: number): ConfidenceLevel {
  if (topRerankScore >= 0.7) return "High";
  if (topRerankScore >= 0.4) return "Medium";
  return "Low";
}

function mapGroqError(err: unknown): RagServiceError {
  if (err instanceof RagServiceError) return err;
  const status = extractErrorStatus(err);
  const message = err instanceof Error ? err.message : String(err);

  if (status === 429 || /rate limit|too many requests|429/i.test(message)) {
    return new RagServiceError({
      message:
        "Groq API rate limit (429) reached. Please wait a few seconds and retry.",
      statusCode: 429,
      errorCode: "GROQ_RATE_LIMIT",
      provider: "groq",
    });
  }

  return new RagServiceError({
    message: `Groq completion failed: ${message}`,
    statusCode: status && status >= 400 && status < 600 ? status : 502,
    errorCode: "GROQ_ERROR",
    provider: "groq",
  });
}

export async function generateGroundedAnswer(
  query: string,
  citations: RerankedCitation[]
): Promise<GroundedLlmResult> {
  const config = getConfig({
    requirePinecone: false,
    requireCohere: false,
    requireGroq: true,
  });

  const groq = new Groq({ apiKey: config.groqApiKey });

  const formattedContext = citations
    .map(
      (c) =>
        `[${c.index}] Title: ${c.title} | Section: ${c.section}\n${c.text}`
    )
    .join("\n\n---\n\n");

  const userPrompt = `Context Snippets:\n${formattedContext}\n\nQuestion: ${query}\n\nProvide a concise, well-structured answer grounded strictly in the snippets above with inline [n] citations, or start with NO_ANSWER: if the context lacks sufficient evidence.`;

  try {
    const completion = await groq.chat.completions.create({
      model: config.groqModel,
      temperature: 0.1,
      max_completion_tokens: 1024,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    });

    const rawContent = normalizeLlmOutput(
      (completion.choices[0]?.message?.content ?? "").trim()
    );
    const promptTokens = completion.usage?.prompt_tokens ?? 0;
    const completionTokens = completion.usage?.completion_tokens ?? 0;

    if (!rawContent) {
      return {
        answer:
          "The model returned an empty response. Please retry or adjust the selected context sources.",
        answered: false,
        confidence: "Insufficient Evidence",
        promptTokens,
        completionTokens,
      };
    }

    const noAnswerMatch = rawContent.match(/^NO_ANSWER:\s*([\s\S]*)$/i);
    if (noAnswerMatch) {
      const explanation =
        noAnswerMatch[1]?.trim() ||
        "The indexed context snippets do not contain enough verified evidence to answer this question.";
      return {
        answer: explanation,
        answered: false,
        confidence: "Insufficient Evidence",
        promptTokens,
        completionTokens,
      };
    }

    const topRerankScore = citations[0]?.rerankScore ?? 0;
    return {
      answer: rawContent,
      answered: true,
      confidence: deriveConfidence(topRerankScore),
      promptTokens,
      completionTokens,
    };
  } catch (err) {
    throw mapGroqError(err);
  }
}
