import fs from "fs";
import path from "path";
import { ingestDocumentPipeline, queryRagPipeline } from "../src/lib/rag/pipeline";

interface GoldEvalItem {
  id: string;
  type: "factual" | "multi_chunk_synthesis" | "unanswerable_refusal";
  query: string;
  expected_answer_keywords: string[];
  expected_section: string | null;
  should_answer: boolean;
}

function loadEnvFileIfPresent(filename: string) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;

  const lines = fs.readFileSync(fullPath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const rawVal = trimmed.slice(eqIndex + 1).trim();
    const val = rawVal.replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvFileIfPresent(".env.local");
  loadEnvFileIfPresent(".env");

  const evalNamespace = "eval";
  const samplePath = path.resolve(process.cwd(), "eval/sample_doc.md");
  const goldPath = path.resolve(process.cwd(), "eval/gold_set.json");

  const sampleText = fs.readFileSync(samplePath, "utf-8");
  const goldSet = JSON.parse(
    fs.readFileSync(goldPath, "utf-8")
  ) as GoldEvalItem[];

  console.log(`Ingesting eval/sample_doc.md into namespace "${evalNamespace}"...`);
  const ingestResult = await ingestDocumentPipeline({
    text: sampleText,
    title: "Enterprise Human-Augmented AI (HAI) Operations & Governance Playbook (v2.4)",
    source: "eval/sample_doc.md",
    namespace: evalNamespace,
  });

  console.log(
    `Indexed ${ingestResult.chunksCreated} chunks (avg ${ingestResult.avgTokens} tokens) in ${ingestResult.timingsMs.total}ms.\n`
  );

  // Brief pause for Pinecone serverless eventual visibility
  await new Promise((resolve) => setTimeout(resolve, 1500));

  const rows: {
    id: string;
    type: string;
    retrievalRecall5: string;
    groundedness: string;
    refusalAccuracy: string;
    latencyMs: number;
    confidence: string;
  }[] = [];

  let answerableCount = 0;
  let recallHits = 0;
  let groundedHits = 0;
  let refusalTotal = 0;
  let refusalHits = 0;
  let totalLatencyMs = 0;

  for (const item of goldSet) {
    const res = await queryRagPipeline({
      query: item.query,
      namespace: evalNamespace,
    });

    totalLatencyMs += res.metrics.timingsMs.total;

    if (item.should_answer) {
      answerableCount += 1;
      const expectedSectionLower = (item.expected_section ?? "").toLowerCase();
      const sectionFound =
        expectedSectionLower.length > 0 &&
        res.citations.some((c) =>
          c.section.toLowerCase().includes(expectedSectionLower)
        );
      if (sectionFound) recallHits += 1;

      const answerLower = res.answer.toLowerCase();
      const keywordsMatched = item.expected_answer_keywords.every((kw) =>
        answerLower.includes(kw.toLowerCase())
      );
      const hasInlineCitations = /\[\d+\]/.test(res.answer);
      const isGrounded = res.answered && keywordsMatched && hasInlineCitations;
      if (isGrounded) groundedHits += 1;

      rows.push({
        id: item.id,
        type: item.type,
        retrievalRecall5: sectionFound ? "PASS" : "FAIL",
        groundedness: isGrounded ? "PASS" : "FAIL",
        refusalAccuracy: "N/A",
        latencyMs: res.metrics.timingsMs.total,
        confidence: res.confidence,
      });
    } else {
      refusalTotal += 1;
      const refusedCleanly = !res.answered;
      if (refusedCleanly) refusalHits += 1;

      rows.push({
        id: item.id,
        type: item.type,
        retrievalRecall5: "N/A",
        groundedness: "N/A",
        refusalAccuracy: refusedCleanly ? "PASS" : "FAIL",
        latencyMs: res.metrics.timingsMs.total,
        confidence: res.confidence,
      });
    }
  }

  const recallPct =
    answerableCount > 0
      ? ((recallHits / answerableCount) * 100).toFixed(0)
      : "0";
  const groundedPct =
    answerableCount > 0
      ? ((groundedHits / answerableCount) * 100).toFixed(0)
      : "0";
  const refusalPct =
    refusalTotal > 0 ? ((refusalHits / refusalTotal) * 100).toFixed(0) : "0";
  const meanLatency = Math.round(totalLatencyMs / Math.max(1, goldSet.length));

  console.log("### CiteLens HAI Gold-Set Evaluation Results\n");
  console.log(
    "| ID | Type | Retrieval Recall@5 | Groundedness (Keywords + Citations) | Refusal Accuracy | Confidence | Latency (ms) |"
  );
  console.log(
    "| :--- | :--- | :---: | :---: | :---: | :--- | :---: |"
  );
  for (const row of rows) {
    console.log(
      `| ${row.id} | ${row.type} | ${row.retrievalRecall5} | ${row.groundedness} | ${row.refusalAccuracy} | ${row.confidence} | ${row.latencyMs} |`
    );
  }
  console.log("");
  console.log(`- **Retrieval Recall@5:** ${recallHits}/${answerableCount} (${recallPct}%)`);
  console.log(`- **Keyword / Groundedness Hit Rate:** ${groundedHits}/${answerableCount} (${groundedPct}%)`);
  console.log(`- **Refusal Accuracy:** ${refusalHits}/${refusalTotal} (${refusalPct}%)`);
  console.log(`- **Mean Latency:** ${meanLatency} ms`);
}

main().catch((err) => {
  console.error("Evaluation failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
