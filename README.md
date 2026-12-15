# CiteLens HAI — Explainable Mini RAG

> **Live Demo:** [citelens-hai.vercel.app](https://citelens-hai.vercel.app) · **Source Code:** [Gauravchaudhary76/citelens-hai](https://github.com/Gauravchaudhary76/citelens-hai) · **Author Resume:** [Your Resume Link]

**CiteLens HAI** is a production-minded **Mini Retrieval-Augmented Generation (RAG)** workbench built around an **"AI-Assist, Human-Verified"** Human-Augmented AI (HAI) workflow. Instead of acting as an opaque black-box chatbot, CiteLens exposes every retrieval stage—token-aware chunking, Maximal Marginal Relevance (MMR) diversity selection, Cohere cross-encoder rerank rank-shift deltas, confidence-gated refusal, interactive inline `[n]` citations, and Human-in-the-Loop (HITL) source exclusion toggles.

---

## Architecture Diagram

```mermaid
flowchart TD
  UI["Client UI (Next.js App Router)"]

  subgraph Ingest["Ingestion Pipeline"]
    IngestAPI["POST /api/ingest or /api/sample"] --> Chunker["Recursive Section Chunker (900 tok, 15% overlap)"]
    Chunker --> EmbedDoc["Cohere embed-v5.0-fast (search_document, 1024-dim)"]
    EmbedDoc --> PineconeUpsert["Pinecone Serverless (SHA-256 IDs, batch 50)"]
  end

  subgraph QueryFlow["Retrieval, Reranking and HITL Loop"]
    QueryAPI["POST /api/query"] --> EmbedQuery["Cohere embed-v5.0-fast (search_query, 1024-dim)"]
    EmbedQuery --> PineconeQuery["Pinecone Top-K 20 (Cosine, includeValues)"]
    PineconeQuery --> MMR["MMR Selector (lambda 0.7, k 10)"]
    MMR --> Rerank["Cohere rerank-v5.0-fast (topN 5 + Rank Shift)"]
    Rerank --> Gate{"Top Rerank Score >= 0.25?"}
    Gate -->|"Below 0.25"| Refusal["Graceful Refusal Mode (Skip LLM, Show Low-Score Chunks)"]
    Gate -->|"0.25 or higher"| Groq["Groq openai/gpt-oss-120b (temp 0.1, Inline Citations)"]
    Groq --> CitedUI["Interactive Cited Answer and Telemetry Bar"]
    CitedUI -->|"HITL Uncheck Source and Re-run"| QueryAPI
  end

  UI -->|"Paste or .txt/.md/.pdf via pdfjs-dist"| IngestAPI
  UI -->|"Query + excludedChunkIds"| QueryAPI
```

---

## Vector DB & Index Configuration

| Setting | Configuration |
| :--- | :--- |
| **Provider** | Pinecone Serverless (`@pinecone-database/pinecone`) |
| **Index Name** | `citelens-mini-rag` (`PINECONE_INDEX_NAME`) |
| **Dimensionality** | `1024` |
| **Similarity Metric** | `cosine` |
| **Namespace Scoping** | All reads, writes, and clears are scoped by `namespace` (default: `"default"`, eval uses `"eval"`) |
| **Upsert Strategy** | Deterministic SHA-256 IDs (`${docId}_chunk_${position}` where `docId` is a 12-char SHA-256 digest of `title::source::text`) upserted in batches of `50` vectors for idempotent re-ingestion |

**Pinecone Chunk Metadata Schema:**
```json
{
  "doc_id": "sha256-prefix-12",
  "source": "eval/sample_doc.md",
  "title": "Enterprise Human-Augmented AI (HAI) Operations & Governance Playbook (v2.4)",
  "section": "2. Agent Onboarding, Nesting, and Calibrated QA Framework",
  "position": 1,
  "token_count": 881,
  "text": "chunk content...",
  "ingested_at": "2026-12-14T13:50:00.000Z"
}
```

---

## RAG Pipeline Parameters

| Stage / Parameter | Value | Notes |
| :--- | :--- | :--- |
| **Token Estimation** | `Math.ceil(text.length / 4)` | Word-boundary safe recursive splitting across `#/##/###` headings → `\n\n` → `\n` → sentences → words |
| **Chunk Size** | `900` tokens | Configurable via `CHUNK_SIZE` (`800–1200`) |
| **Chunk Overlap** | `15%` (~135 tokens) | Configurable via `CHUNK_OVERLAP_RATIO`; trimmed to clean word boundaries |
| **Embedding Model** | `embed-v5.0-fast` | Cohere API v2 (`128K` context, Matryoshka `1024`-dim `float`, `search_document` / `search_query`) |
| **Vector Retrieval** | `topK = 20` | `includeValues: true`, `includeMetadata: true`, filters out HITL `excludedChunkIds` |
| **MMR Selection** | `λ = 0.7`, `k = 10` | Genuine cosine-similarity MMR balancing query relevance and inter-chunk diversity |
| **Reranker** | `rerank-v5.0-fast`, `topN = 5` | Calibrated `[0, 1]` relevance score + `rankShift = vectorRank - rerankRank` |
| **Refusal Gate** | `RERANK_THRESHOLD = 0.25` | Skips LLM call when top rerank score `< 0.25`; also parses `NO_ANSWER:` prefix |
| **LLM Provider** | `openai/gpt-oss-120b` (Groq) | `temperature: 0.1`, `max_completion_tokens: 1024`, strict `[1]..[N]` inline citation grounding |

---

## Quick-Start Guide

### 1. Create Pinecone Serverless Index
In the Pinecone Console, create a free Serverless index named `citelens-mini-rag` with **dimension `1024`** and **metric `cosine`**.

### 2. Local Development
```bash
npm install
cp .env.example .env.local
# Fill PINECONE_API_KEY, COHERE_API_KEY, and GROQ_API_KEY in .env.local
npm run dev
```
Open `http://localhost:3000`, click **Load Sample Playbook**, and test the clickable sample queries or upload `.txt`, `.md`, or `.pdf` files.

> **Cohere Trial Key Note:** If your Cohere Trial key enforces model tier restrictions on `v5.0`, swap `COHERE_EMBED_MODEL=embed-v4.0` and `COHERE_RERANK_MODEL=rerank-v3.5` in `.env.local`—both support `1024` dimensions with no code changes.

### 3. Tests, Typecheck & Build
```bash
npx tsc --noEmit
npm run lint
npm run test
npm run build
```

### 4. Docker (Multi-Stage Production Build)
```bash
docker build -t citelens-hai .
docker run -p 3000:3000 --env-file .env.local citelens-hai
```

### 5. Deploy to Vercel
1. Push the repository to GitHub and import it in Vercel.
2. Add the environment variables from `.env.example` in **Project Settings → Environment Variables**.
3. Deploy. All API routes run strictly server-side (`runtime = "nodejs"`), and PDF text extraction runs client-side in the browser via `pdfjs-dist` so serverless functions avoid native canvas dependencies.

---

## Evaluation Results (5 Q/A Gold Set)

Run the live end-to-end evaluation against `eval/sample_doc.md` and `eval/gold_set.json`:
```bash
npm run eval
```

### Metric Definitions
- **Retrieval Recall@5:** Percentage of answerable gold queries (`Q1–Q4`) whose `expected_section` appears in the top-5 Cohere reranked citations.
- **Keyword / Groundedness Hit Rate:** Percentage of answerable gold queries where the response contains all expected factual keywords and inline `[n]` citations.
- **Refusal Accuracy:** Percentage of unanswerable queries (`Q5`) cleanly refused (`answered: false`) without fabricating numbers or policies.

### Gold-Set Summary Table *(Live run via `npm run eval` against `eval` namespace)*

| ID | Type | Retrieval Recall@5 | Groundedness (Keywords + Citations) | Refusal Accuracy | Confidence | Latency (ms) |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| Q1 | `factual` | PASS | PASS | N/A | High | 5884 |
| Q2 | `factual` | PASS | PASS | N/A | High | 3214 |
| Q3 | `factual` | PASS | FAIL | N/A | High | 26493 |
| Q4 | `multi_chunk_synthesis` | PASS | PASS | N/A | High | 28965 |
| Q5 | `unanswerable_refusal` | N/A | N/A | PASS | Insufficient Evidence | 5655 |

- **Retrieval Recall@5:** `4/4 (100%)`
- **Keyword / Groundedness Hit Rate:** `3/4 (75%)` *(Q3 accurately cited `2 hours` and `48 hours` SLAs with `[1][2]`, omitting `ISO 27001` since the prompt only asked for incident SLAs while retrieving Section 4 in top-2)*
- **Refusal Accuracy:** `1/1 (100%)`
- **Mean Latency:** `14042 ms` *(dominated by `openai/gpt-oss-120b` reasoning completions on multi-chunk synthesis)*

---

## Remarks (Limits, Trade-offs & Next Steps)

- **Why `embed-v5.0-fast` over `embed-english-v3.0`:** Older `embed-english-v3.0` models silently truncate inputs beyond `512` tokens, dropping nearly half of a `900`-token section chunk. `embed-v5.0-fast` supports a `128K` context window with Matryoshka `1024`-dim embeddings so full section chunks are encoded without truncation.
- **Free-Tier Rate Limits & Resilience:** Cohere Trial keys enforce RPM/monthly call limits, Groq free-tier enforces TPM limits, and Pinecone Serverless has free-tier storage caps. CiteLens batches embeds (`<= 96`) and upserts (`<= 50`), catches `429` provider responses with `Retry-After` headers and user-friendly retry messages, and enforces a `200KB` ingest payload cap.
- **Latency vs. Accuracy Trade-off:** Running MMR (`k=10`) plus cross-encoder reranking (`topN=5`) adds roughly `150–250ms` over single-stage vector search, in exchange for materially higher top-5 precision, reduced redundancy, calibrated `[0, 1]` refusal gating, and transparent `Vector # → Rerank #` explainability.
- **Heuristic Cost & Token Telemetry:** The UI displays per-query token counts (from Groq usage metadata) and rough USD cost estimates based on published Groq + Cohere pricing rates; these are transparency approximations rather than exact billing ledger figures.
- **Next Steps for Production Scale:**
  1. **Hybrid Search (BM25 + Dense RRF):** Combine sparse lexical matching with dense semantic retrieval via Reciprocal Rank Fusion for exact policy/SKU ID lookups.
  2. **SSE Token Streaming:** Stream Groq completions incrementally to reduce perceived time-to-first-token.
  3. **OpenTelemetry Tracing:** Export per-stage spans (`chunk`, `embed`, `pinecone`, `mmr`, `rerank`, `llm`) to an APM collector.
  4. **Automated CI Regression Pipelines:** Run Ragas / LangSmith faithfulness and answer-relevancy checks on every prompt or chunking change.
