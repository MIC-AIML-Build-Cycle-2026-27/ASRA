# Cross-Module API Contract (v1 — Draft for Week 1 Sign-Off)

> **Status:** Week 1 Draft (Dec 4 – Dec 10, 2026) · **Owners:** Anas Arfeen (`@Anasarfeen123`) & Udarsh Goyal (`@udarshcodes`)  
> **Rule:** Per the [Team Weekly Plan](../../README.md), API/OpenAPI payloads, the parsed-paper JSON schema, the vector DB interface, and the sandbox API are locked in Weeks 1–2 and only changed after notifying the team.

---

## 1. Conventions & Authentication

- **Base path:** `/api/v1`
- **Content type:** `application/json` (except multipart file uploads on `/api/v1/storage/upload`)
- **IDs:** UUID v4 strings (`"550e8400-e29b-41d4-a716-446655440000"`)
- **Timestamps:** ISO-8601 UTC (`"2026-12-06T09:00:00Z"`)
- **Authentication:** All `/api/v1/*` endpoints (except `/health`) require a Supabase Auth JWT in the `Authorization` header:
  ```http
  Authorization: Bearer <supabase_access_token>
  ```
- **Standard error envelope:**
  ```json
  {
    "error": {
      "code": "RESOURCE_NOT_FOUND",
      "message": "Research job not found.",
      "details": {}
    }
  }
  ```

---

## 2. Async Research Job Lifecycle

All long-running research pipelines execute asynchronously behind the FastAPI gateway.

| Stage (`status`) | Description | Next states |
|---|---|---|
| `queued` | Job persisted; waiting for worker | `discovering`, `failed` |
| `discovering` | Query planning & academic API search | `analyzing`, `failed` |
| `analyzing` | PDF parsing, chunking, RAG synthesis, gap detection, hypothesis generation | `validating_hypothesis`, `failed` |
| `validating_hypothesis` | Critic Stage 1 checks claims, evidence & hypothesis | `experimenting`, `analyzing` (revise), `failed` |
| `experimenting` | Experiment planning & Docker sandbox execution | `validating_results`, `failed` |
| `validating_results` | Critic Stage 2 validates metrics, baselines & reproducibility | `completed`, `experimenting` (revise), `failed` |
| `completed` | Final structured report & artifacts persisted | — |
| `failed` | Unrecoverable error recorded in `error_message` | — |

---

## 3. Gateway REST & Live Status Endpoints (Frontend ↔ Backend)

### 3.1 Health Check
- `GET /health` → `200 OK`
  ```json
  { "status": "ok", "version": "0.1.0" }
  ```

### 3.2 Submit Research Job
- `POST /api/v1/research/jobs`
- **Request:**
  ```json
  {
    "query": "Can sparse attention reduce memory overhead in long-context protein folding transformers without losing TM-score?",
    "max_papers": 10,
    "run_experiments": true,
    "uploaded_paper_ids": []
  }
  ```
- **Response (`202 Accepted`):**
  ```json
  {
    "job_id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "queued",
    "created_at": "2026-12-06T09:00:00Z"
  }
  ```

### 3.3 List & Poll Research Jobs
- `GET /api/v1/research/jobs` → list jobs owned by authenticated user (`limit`, `offset`).
- `GET /api/v1/research/jobs/{job_id}` → `200 OK`:
  ```json
  {
    "job_id": "550e8400-e29b-41d4-a716-446655440000",
    "query": "Can sparse attention reduce memory overhead...",
    "status": "analyzing",
    "progress_pct": 42,
    "current_step": "Extracting claims from 8 parsed papers",
    "critic_iterations": { "stage_1": 0, "stage_2": 0 },
    "created_at": "2026-12-06T09:00:00Z",
    "updated_at": "2026-12-06T09:02:15Z",
    "error": null
  }
  ```

### 3.4 Live Job Progress Stream
- `GET /api/v1/research/jobs/{job_id}/events` (Server-Sent Events) **or** `WS /api/v1/ws/research/jobs/{job_id}` (Udarsh finalises transport in Week 1/3).
- **Event payload:**
  ```json
  {
    "job_id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "discovering",
    "progress_pct": 15,
    "message": "Fetched 12 candidate papers from arXiv and Semantic Scholar",
    "timestamp": "2026-12-06T09:00:25Z"
  }
  ```

### 3.5 Discovered Papers for a Job
- `GET /api/v1/research/jobs/{job_id}/papers` → returns array of `UnifiedPaperMetadata` plus parse status (`pending`, `parsed`, `failed`).

### 3.6 Final Research Report
- `GET /api/v1/research/jobs/{job_id}/report` → `200 OK`:
  ```json
  {
    "job_id": "550e8400-e29b-41d4-a716-446655440000",
    "query": "...",
    "executive_summary": "...",
    "research_gaps": [
      { "id": "gap-1", "description": "...", "supporting_paper_ids": ["paper-1"] }
    ],
    "hypothesis": {
      "statement": "...",
      "rationale": "...",
      "critic_stage_1": { "verdict": "accept", "notes": "..." }
    },
    "claims": [
      {
        "claim_id": "claim-1",
        "text": "...",
        "verification_status": "verified",
        "confidence": 0.89,
        "evidence": [
          {
            "paper_id": "paper-1",
            "section_id": "sec-4.2",
            "quote": "...",
            "citation_key": "[12]"
          }
        ]
      }
    ],
    "experiment": {
      "sandbox_run_id": "run-1",
      "status": "succeeded",
      "metrics": { "tm_score": 0.84, "peak_vram_gb": 6.2 },
      "critic_stage_2": { "verdict": "accept", "notes": "..." }
    },
    "artifacts": [
      { "artifact_id": "art-1", "kind": "report_markdown", "filename": "report.md" },
      { "artifact_id": "art-2", "kind": "notebook", "filename": "reproduction.ipynb" },
      { "artifact_id": "art-3", "kind": "chart", "filename": "metrics.png" }
    ],
    "citations": []
  }
  ```

### 3.7 Storage Upload & Artifact Download (Anas)
- `POST /api/v1/storage/upload` (`multipart/form-data` with `file` PDF, optional `job_id`) → `201 Created`:
  ```json
  {
    "paper_upload_id": "up-123",
    "storage_path": "raw-pdfs/<user_id>/<uuid>.pdf",
    "filename": "paper.pdf",
    "size_bytes": 1482910
  }
  ```
- `GET /api/v1/storage/artifacts/{artifact_id}` → returns a short-lived Supabase Storage signed URL (or redirects/streams):
  ```json
  {
    "artifact_id": "art-1",
    "filename": "report.md",
    "content_type": "text/markdown",
    "download_url": "https://<project>.supabase.co/storage/v1/object/sign/..."
  }
  ```

---

## 4. Internal Module Contracts (Backend Subsystems)

### 4.1 Discovery Module (`backend/app/services/discovery/` — Sanjay)
Normalises results from Semantic Scholar, arXiv, Crossref, and OpenAlex into `UnifiedPaperMetadata`:
```json
{
  "paper_id": "uuid-or-canonical-id",
  "doi": "10.48550/arXiv.2401.00001",
  "arxiv_id": "2401.00001",
  "source": "arxiv",
  "title": "Paper Title",
  "authors": ["Author A", "Author B"],
  "year": 2025,
  "venue": "NeurIPS",
  "abstract": "...",
  "pdf_url": "https://arxiv.org/pdf/2401.00001.pdf",
  "code_repo_url": "https://github.com/org/repo",
  "citation_count": 42
}
```

The [Week 1 discovery benchmark](../decisions/academic-api-benchmark.md) found uneven
coverage for venue, abstracts, PDF links, code links and citation counts. The decision
note records proposed nullable fields for team review.

### 4.2 Document Parsing Module (`backend/app/services/analysis/` — Lakshnaa)
Converts a raw PDF in Object Storage into `ParsedPaperDocument` JSON (persisted in `parsed-json` bucket):
```json
{
  "paper_id": "paper-1",
  "title": "Paper Title",
  "abstract": "...",
  "sections": [
    {
      "section_id": "sec-1",
      "heading": "1. Introduction",
      "level": 1,
      "paragraphs": [
        {
          "paragraph_id": "p-1",
          "text": "Prior work [1] showed...",
          "inline_citations": ["ref-1"]
        }
      ]
    }
  ],
  "tables": [
    { "table_id": "tbl-1", "caption": "Table 1: ...", "markdown": "| Model | Acc |\n|---|---|\n| A | 91.2 |" }
  ],
  "code_snippets": [
    { "snippet_id": "code-1", "language": "python", "content": "..." }
  ],
  "references": [
    { "ref_id": "ref-1", "raw": "Author et al., 2024", "doi": "10.xxxx/yyyy", "title": "..." }
  ]
}
```

### 4.3 Vector DB & RAG Interface (`backend/app/memory/` & `backend/app/services/rag/` — Harmeet & Alok)
- **Chunk Ingestion Contract:**
  ```json
  {
    "chunk_id": "paper-1:sec-1:0",
    "paper_id": "paper-1",
    "job_id": "job-uuid",
    "section_id": "sec-1",
    "section_heading": "1. Introduction",
    "text": "...",
    "token_count": 320,
    "metadata": { "year": 2025, "doi": "..." },
    "embedding": [0.012, -0.034]
  }
  ```
- **Query Contract (`retrieve`):**
  - Input: `{ "job_id": "job-uuid", "query_text": "...", "top_k": 8, "paper_ids": null, "section_filter": null }`
  - Output: list of `{ "chunk_id", "paper_id", "section_id", "text", "score", "metadata" }`
- **Week 1 RAG Notes (`Alok`):**
  - `ChunkRecord.metadata` preserves `section_category`, `chunk_type` (`abstract` | `prose` | `table` | `code`), `paragraph_ids`, and `inline_citations` for downstream claim verification and metadata filtering.
  - `section_filter` supports `section_id`, `section_category`, or `section_heading` substring (`str | list[str] | null`).
  - See [`docs/decisions/rag-embeddings-chunking-study.md`](../decisions/rag-embeddings-chunking-study.md) for the Week 1 embedding/chunking evaluation and `pgvector` dimension guidance (`384` vs `768`).

### 4.4 Agent & Critic Validation Interface (`backend/app/services/agents/` — Amrit)
- **Critic Report (`CriticReport`):**
  ```json
  {
    "stage": "stage_1_hypothesis",
    "verdict": "accept",
    "score": 0.85,
    "issues": [],
    "revision_instructions": null,
    "checked_at": "2026-12-06T09:05:00Z"
  }
  ```
  `verdict` is strictly `"accept"` or `"revise"` (routing back per the Research Pipeline).

### 4.5 Experiment Sandbox API (`backend/app/services/sandbox/` — Pranav)
- **Execution Request (`SandboxRunRequest`):**
  ```json
  {
    "job_id": "job-uuid",
    "run_id": "run-uuid",
    "repo_url": "https://github.com/org/repo",
    "entrypoint_script": "python reproduce.py",
    "files": { "reproduce.py": "import json\n..." },
    "timeout_seconds": 120,
    "memory_limit_mb": 2048,
    "allow_network": false
  }
  ```
- **Execution Result (`SandboxRunResult`):**
  ```json
  {
    "run_id": "run-uuid",
    "exit_code": 0,
    "timed_out": false,
    "duration_ms": 14320,
    "stdout": "...",
    "stderr": "",
    "metrics": { "accuracy": 0.912 },
    "artifact_paths": ["sandbox-artifacts/<job_id>/<run_id>/plot.png"]
  }
  ```

### 4.6 Object Storage Buckets (`Supabase Storage` — Anas)
| Bucket | Access | Path Convention | Producer |
|---|---|---|---|
| `raw-pdfs` | Private | `<user_id>/<job_id>/<paper_id>.pdf` | Discovery / User Upload |
| `parsed-json` | Private | `<job_id>/<paper_id>.json` | Document Parser |
| `sandbox-artifacts` | Private | `<job_id>/<run_id>/<filename>` | Experiment Sandbox |
| `final-reports` | Private | `<job_id>/<filename>` | Report Generator |

---

## 5. Week 1 Sign-Off Checklist

- [ ] **Udarsh (`@udarshcodes`)**: Confirm REST paths, SSE vs WebSocket for `/events`, and OpenAPI alignment with FastAPI skeleton.
- [ ] **Lakshnaa (`@lakshhnaa`)**: Confirm `ParsedPaperDocument` fields (`sections`, `inline_citations`, `tables`, `references`).
- [ ] **Sanjay (`@DarkMaker24`)**: Confirm `UnifiedPaperMetadata` fields across arXiv / Semantic Scholar / Crossref / OpenAlex.
- [ ] **Harmeet (`@HarmeetCodes`) & Alok (`@ALOK-SINGH-CHAUHAN`)**: Confirm `ChunkRecord` and retrieval query/hit shapes. *(Alok confirmed via Week 1 RAG prototype & study; awaiting Harmeet's `pgvector` dimension lock.)*
- [x] **Pranav (`@Pranavcodes24x7`)**: Confirm `SandboxRunRequest` / `SandboxRunResult` and relational DB foreign keys. *(Confirmed: isolation pattern in [`sandbox-docker-patterns.md`](../decisions/sandbox-docker-patterns.md), FKs in [`db-schema.md`](db-schema.md). Proposed optional additions — `cpu_limit`, result `status`/`error_message` — listed there for group approval, not yet applied.)*
- [ ] **Amrit (`@ojhaamrit098-rgb`)**: Confirm `CriticReport` and claim-evidence linkage fields.
