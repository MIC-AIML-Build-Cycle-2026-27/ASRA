# RAG Patterns, Embedding Models & Section-Aware Chunking Study (Week 1)

> **Author:** Alok Singh Chauhan (`@ALOK-SINGH-CHAUHAN`)  
> **Area:** RAG Pipeline (`backend/app/services/rag/`)  
> **Related Teams:** Harmeet (`@HarmeetCodes`, Vector DB), Lakshnaa (`@lakshhnaa`, Document Parsing), Amrit (`@ojhaamrit098-rgb`, Agents & Critic), Pranav (`@Pranavcodes24x7`, DB Schema)  
> **Status:** Week 1 Study & Prototype Complete (Dec 4 – Dec 10, 2026)

---

## 1. Objective

Deliver ASRA's Week 1 RAG foundation:
1. Evaluate **RAG architecture patterns** suited for scientific discovery, claim verification, and two-stage Critic loops.
2. Evaluate **embedding models** across retrieval quality, context length, CPU footprint, and `pgvector` schema compatibility.
3. Evaluate **section-aware chunking** against fixed-window and paragraph baselines on `ParsedPaperDocument` inputs.
4. Build and benchmark a **working retrieval prototype** on 3 sample papers (`backend/app/services/rag/`).
5. Confirm frozen `ChunkRecord` and `RetrievalRequest` / `RetrievalHit` contracts in [`docs/contracts/api-contract.md`](../contracts/api-contract.md).

---

## 2. Evaluation of RAG Patterns for ASRA

Scientific research synthesis and claim verification have stricter requirements than generic open-domain QA: exact terminology (model names, metrics, gene/protein IDs, citations), provenance back to `(paper_id, section_id, paragraph_id, inline_citations)`, and rejection of unsupported claims.

| RAG Pattern | How It Works | Strengths for ASRA | Weaknesses / Risks | Week 1–4 Decision |
|---|---|---|---|---|
| **Naive Dense RAG** | Single dense vector top-$K$ lookup over flat chunks | Simple, low latency, captures paraphrases | Misses exact acronyms/metrics (`FEVER`, `F1`, `TM-score`), vulnerable to chunk boundary loss | **Baseline only** |
| **Hybrid RAG (Dense + BM25 via RRF)** | Runs dense cosine search + sparse BM25 lexical search in parallel and fuses via Reciprocal Rank Fusion ($k=60$) | Combines semantic recall with exact technical/entity precision; zero extra LLM calls; deterministic | Requires storing/indexing text alongside `pgvector` (PostgreSQL `tsvector` + GIN or in-memory BM25 per job) | **Selected Core Default (Weeks 1–3)** |
| **Hierarchical / Parent-Child Section-Aware RAG** | Indexes granular 300–400 token chunks with section metadata (`section_id`, `section_category`, `paragraph_ids`, `inline_citations`) and expands/filters by section | Prevents cross-section bleed; preserves exact citation keys and table markdown for Critic & Report views | Depends on structured parser output (`ParsedPaperDocument`) | **Selected Chunking & Metadata Pattern (Weeks 1–3)** |
| **Cross-Encoder Re-Ranking + Metadata Filtering** | Retrieves top-25 hybrid candidates filtered by `paper_ids` / `section_filter`, then re-ranks to top-5/8 | Higher precision for claim verification (`SUPPORTS`/`REFUTES`) and gap detection | Adds inference latency (~50–200 ms/query on CPU) | **Planned for Week 4** (`bge-reranker-base` / lightweight cross-encoder) |
| **Corrective / Self-RAG Loop** | Evaluates retrieved relevance & claim support (`ISREL` / `ISSUP`-style critique) and triggers re-retrieval on failure | Directly prevents hallucinated citations | Requires agent orchestration and structured Critic verdicts | **Handled via ASRA Critic Stage 1 & 2 (`Amrit`) over RAG evidence** |

---

## 3. Embedding Model Comparison

All models are evaluated against ASRA's constraints: English scientific prose + Markdown tables, `pgvector` HNSW index compatibility ($\le 2000$ dims for `vector`), and CPU-viable staging latency.

| Model | Dim | Max Tokens | Size (approx.) | Scientific Domain Fit | CPU Speed | Trade-offs |
|---|---:|---:|---:|---|---|---|
| `sentence-transformers/all-MiniLM-L6-v2` | 384 | 256 | ~90 MB | Moderate (general English) | Very fast (~11 ms/query) | Truncates chunks $>256$ tokens; weak on dense biomedical/ML jargon alone |
| `BAAI/bge-small-en-v1.5` | 384 | 512 | ~130 MB | Strong English MTEB | Fast on CPU | 512-token window fits 350-token chunks comfortably; lightweight for free/small staging |
| `BAAI/bge-base-en-v1.5` | 768 | 512 | ~440 MB | Very strong English retrieval | Moderate on CPU | 2x vector storage vs 384d; strong quality/cost balance |
| `allenai/specter2_base` | 768 | 512 | ~440 MB | Purpose-built for scientific papers & citations | Moderate on CPU | Trained on S2ORC/citations; adapter-based for ad-hoc query vs doc |
| `nomic-ai/nomic-embed-text-v1.5` | 768 (Matryoshka 256–768) | 8192 | ~550 MB | Strong long-context retrieval | Moderate on CPU | Long context + Matryoshka truncation to 384d/512d if needed |
| `BAAI/bge-m3` | 1024 | 8192 | ~2.27 GB | Very strong multilingual + dense/sparse/ColBERT | Slow on CPU (~7.3–13.6 s / 20 chunks; ~141–166 ms/query) | Too heavy for CPU-only CI/staging containers without GPU |

### Recommendation for Week 2 Lock with Harmeet (`pgvector`)
- Keep `Embedder` abstracted behind the unified protocol in `backend/app/services/rag/embedder.py`.
- **Recommended default for Week 2 staging:** Lock **`VECTOR(384)`** with `BAAI/bge-small-en-v1.5` (512-token window, ~130 MB, fast CPU inference, `all-MiniLM-L6-v2` compatible for offline/dev fallback) **or** **`VECTOR(768)`** (`BAAI/bge-base-en-v1.5` / `allenai/specter2_base`) if staging RAM permits $>1$ GB for model weights.
- **Avoid `BAAI/bge-m3` (1024d) as the default CPU staging encoder** due to ~30x–45x slower CPU ingestion latency observed in our local prototype benchmark below.
- **CI / Unit Tests:** Use `HashingTFEmbedder(dimension=384)` (zero ML weights, deterministic, sub-millisecond).

---

## 4. Section-Aware Chunking Study

Lakshnaa's `ParsedPaperDocument` contract (`docs/contracts/api-contract.md` §4.2) already outputs structured `abstract`, hierarchical `sections[].paragraphs[]` (with `inline_citations`), `tables[]` (Markdown), and `code_snippets[]`.

### Evaluated Strategies
1. **Fixed-Window (`FixedWindowChunker`):** Flattens the paper and slices sliding token windows (`160–350` tokens). Breaks section boundaries, mixes e.g. *Methods* and *Experiments* into one chunk, and loses clean `section_id` attribution.
2. **Paragraph-Level (`ParagraphChunker`):** Emits one chunk per paragraph. Preserves boundaries (`0%` bleed), but short 40–70 token paragraphs fragment multi-sentence context and inflate chunk counts.
3. **Section-Aware Hierarchical (`SectionAwareChunker` — Selected):**
   - Indexes `abstract` as `section_id="abstract"`, `section_heading="Abstract"`.
   - Accumulates consecutive paragraphs **strictly within the same section** up to `target_tokens=350` (`max_tokens=450`), carrying `overlap_tokens=50` on sentence boundaries **within the same section only**.
   - Splits oversized paragraphs (`> max_tokens`) cleanly on sentence boundaries while preserving `paragraph_ids` and deduplicated `inline_citations`.
   - Indexes Markdown `tables[]` (`section_category="table"`) and `code_snippets[]` (`section_category="code"`) as dedicated self-contained chunks.
   - Prepends a lightweight contextual header `[Paper Title | Section Heading]` **only to the text passed to the embedder**, keeping `ChunkRecord.text` clean for exact quote verification by Amrit's Critic chain.

---

## 5. Prototype Benchmark Results (3 Sample Papers, 12 Queries)

Prototype implemented in `backend/app/services/rag/` and evaluated on 3 curated `ParsedPaperDocument` JSON fixtures (`backend/app/services/rag/samples/`):
1. **Lewis et al. (2020)** — *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks* (`arXiv:2005.11401`)
2. **Wadden et al. (2020)** — *Fact or Fiction: Verifying Scientific Claims* (`arXiv:2004.14974`, SciFact)
3. **Asai et al. (2023)** — *Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection* (`arXiv:2310.11511`)

Evaluated across 12 ground-truth queries (`benchmark_queries.json`) measuring strict `(expected_paper_id, expected_section_id)` retrieval (`Hit@1`, `Recall@3`, `Recall@5`, `MRR@5`), `Cross-Section Bleed %`, and CPU latency (Apple Silicon CPU, Python 3.11, offline local HF cache):

| Chunker | Embedder | Retriever | Chunks | AvgTok | Bleed% | Hit@1 | R@3 | R@5 | MRR@5 | Ingest(ms) | Query(ms) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `fixed_window` | `hashing-ngram-384` | `hybrid_rrf` | 16 | 157.3 | **81.2%** | 0.417 | 0.917 | 0.917 | 0.653 | 7.9 | 1.10 |
| `paragraph` | `hashing-ngram-384` | `hybrid_rrf` | 32 | 64.8 | 0.0% | 0.833 | 1.000 | 1.000 | 0.903 | 7.1 | 1.53 |
| `section_aware` | `hashing-ngram-384` | `bm25` | 20 | 105.3 | 0.0% | 0.833 | 1.000 | 1.000 | 0.917 | 7.3 | 0.46 |
| `section_aware` | `hashing-ngram-384` | `dense` | 20 | 105.3 | 0.0% | 0.917 | 1.000 | 1.000 | 0.944 | 6.7 | 0.69 |
| `section_aware` | `hashing-ngram-384` | `hybrid_rrf` | 20 | 105.3 | 0.0% | 0.917 | 1.000 | 1.000 | 0.944 | 6.8 | 1.19 |
| `section_aware` | `sentence-transformers/all-MiniLM-L6-v2` (384d) | `dense` | 20 | 105.3 | 0.0% | 0.917 | 1.000 | 1.000 | 0.958 | 299.2 | 11.52 |
| `section_aware` | `sentence-transformers/all-MiniLM-L6-v2` (384d) | `hybrid_rrf` | 20 | 105.3 | **0.0%** | **1.000** | **1.000** | **1.000** | **1.000** | 238.0 | 12.05 |
| `section_aware` | `BAAI/bge-m3` (1024d) | `dense` | 20 | 105.3 | 0.0% | 0.917 | 1.000 | 1.000 | 0.958 | 13596.8 | 141.43 |
| `section_aware` | `BAAI/bge-m3` (1024d) | `hybrid_rrf` | 20 | 105.3 | **0.0%** | **1.000** | **1.000** | **1.000** | **1.000** | 7319.0 | 166.36 |

*Command to reproduce:*
```bash
cd backend
python3 -m app.services.rag.evaluate
# With cached HuggingFace models:
HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 python3 -m app.services.rag.evaluate --include-hf
```

### Key Takeaways
1. **Section-aware chunking is critical for citation attribution:** Fixed-window chunking produced **81.2% cross-section bleed** and dropped `Hit@1` to `0.417` (`MRR@5 = 0.653`). Section-aware chunking reduced bleed to **0.0%** and lifted `Hit@1` to `0.917` (`1.000` with dense+BM25 RRF) using fewer chunks than paragraph splitting (`20` vs `32`).
2. **Hybrid RRF beats pure Dense and pure BM25:** Adding BM25 via RRF (`dense_weight=0.65`, `bm25_weight=0.35`, `k=60`) raised both `all-MiniLM-L6-v2` and `BAAI/bge-m3` from `0.917 Hit@1 / 0.958 MRR@5` to **`1.000 Hit@1 / 1.000 MRR@5`**, eliminating misses on exact metric/dataset queries.
3. **Model sizing:** `all-MiniLM-L6-v2` achieved the same `1.000 MRR@5` as `BAAI/bge-m3` under hybrid RRF while running **~30x faster at ingestion** (`238.0 ms` vs `7319.0 ms`) and **~14x faster at query time** (`12.05 ms` vs `166.36 ms`).

---

## 6. Frozen Contract Confirmation (with Harmeet, Lakshnaa & Amrit)

The prototype validates Section 4.3 of [`docs/contracts/api-contract.md`](../contracts/api-contract.md) with zero breaking changes to top-level keys:
- **`ChunkRecord` top-level fields:** `chunk_id`, `paper_id`, `job_id`, `section_id`, `section_heading`, `text`, `token_count`, `metadata`, `embedding`.
- **Canonical `chunk_id` format:** `"{paper_id}:{section_id}:{chunk_index}"` (e.g., `"paper-rag-2020:sec-2:0"`).
- **Recommended `ChunkRecord.metadata` keys** (for Harmeet's `pgvector` JSONB filtering & Amrit's citation verification):
  - `year`, `doi`, `arxiv_id`, `title`
  - `section_category` (`abstract` | `introduction` | `related_work` | `methods` | `experiments` | `results` | `discussion` | `conclusion` | `table` | `code` | `other`)
  - `section_level`, `chunk_type` (`abstract` | `prose` | `table` | `code`)
  - `paragraph_ids` (`list[str]`), `inline_citations` (`list[str]`)
- **`RetrievalRequest` / `RetrievalHit`:** `section_filter` accepts `section_id`, `section_heading` substring, or `section_category` (`str | list[str] | None`), returning `RetrievalHit` items (`chunk_id`, `paper_id`, `section_id`, `text`, `score`, `metadata`).

---

## 7. Next Steps (Week 2)

1. Confirm final `VECTOR(384)` vs `VECTOR(768)` column dimension with **Harmeet** (`@HarmeetCodes`) and **Pranav** (`@Pranavcodes24x7`) before DB migrations.
2. Connect `SectionAwareChunker` + `Embedder` + `HybridRRFRetriever` to Harmeet's `pgvector` + PostgreSQL `tsvector` store.
3. Benchmark `BAAI/bge-small-en-v1.5` (384d) and `BAAI/bge-base-en-v1.5` (768d) on a larger multi-paper validation set once online weights are pulled in dev/staging.
