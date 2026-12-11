# Architecture

> Status: Foundation. Frontend scaffolded; backend services in progress.

## Overview

The frontend sends requests to an API gateway (FastAPI). The gateway orchestrates four services: Discovery, Analysis, Experiment and Critic. All services read and write a shared Research Memory.

## System architecture

```mermaid
flowchart TD
    FE[Frontend] --> GW[API / Gateway]
    GW --> D[Discovery Service]
    GW --> A[Analysis Service]
    GW --> E[Experiment Service]
    GW --> C[Critic Service]
    D --> AP[Academic APIs / Search]
    A --> PDF[PDF / Text Extraction]
    A --> KG[Claim DB + Knowledge Graph]
    E --> SB[Sandbox - Docker]
    C --> VR[Validation Reports]
    AP & PDF & KG & SB --> M[(Research Memory<br/>PostgreSQL, pgvector,<br/>Object Storage, Knowledge Graph)]
```

> **Note:** Discovery, Analysis, and Experiment read/write **Research Memory** directly; **Critic** remains an independent validation component.

## Research pipeline

```mermaid
flowchart TD
    Q[Research Question] --> DM[Discovery: query planning, search, collection]
    DM --> AM[Analysis: extraction, RAG, synthesis]
    AM --> G[Research Gap Detection]
    G --> H[Hypothesis Generation]
    H --> C1{Critic Stage 1}
    C1 -- fail / revise --> H
    C1 -- pass --> EX[Experiment: plan, dataset, baseline, code]
    EX --> SBX[Docker Sandbox: run, metrics, ablation]
    SBX --> R[Results & Analysis]
    R --> C2{Critic Stage 2}
    C2 -- fail / revise --> EX
    C2 -- accept --> OUT[Final Output: report, notebook, charts, citations]
```

## Components

| Component | Responsibility | Location in repo | Owner |
|---|---|---|---|
| Frontend (Core UI) | Workflow interface, task submission, paper list, progress & report views | `frontend/` | `@PRODHOSH` |
| Frontend (Auth & Storage) | Supabase Auth flow, protected routes, PDF upload & artifact downloads | `frontend/` | `@Anasarfeen123` |
| Frontend (API & Live Status) | Typed API client, mock server, live job progress wiring | `frontend/` | `@udarshcodes` |
| API / Gateway | FastAPI service endpoints, auth middleware & async job orchestration | `backend/app/api/` | `@udarshcodes`, `@Anasarfeen123` |
| Discovery Service | Academic API connectors (arXiv, Semantic Scholar, OpenAlex, Crossref) | `backend/app/services/discovery/` | `@DarkMaker24` |
| Document Intelligence | Academic PDF parsing to structured JSON & citation mapping | `backend/app/services/analysis/` | `@lakshhnaa` |
| RAG Pipeline | Chunking, embeddings, vector retrieval & re-ranking | `backend/app/services/rag/` | `@ALOK-SINGH-CHAUHAN` |
| Agents & Critic | LLM orchestration, claim extraction, Stage 1 & 2 Critic validation | `backend/app/services/agents/` | `@ojhaamrit098-rgb` |
| Experiment & Sandbox | Isolated Docker sandbox execution, metrics & artifacts | `backend/app/services/experiment/`, `backend/app/services/sandbox/` | `@Pranavcodes24x7` |
| Research Memory | PostgreSQL schema, migrations, vector DB & Supabase Storage | `backend/app/memory/` | `@HarmeetCodes`, `@Pranavcodes24x7`, `@Anasarfeen123` |

## Key decisions

| Decision | Alternatives considered | Reason | Date |
|---|---|---|---|
| Separate `frontend/` and `backend/` folders | Single `src/` | Different runtimes and CI jobs | 2026-10-10 |
| Modular `backend/app/services/*` + `memory/` layout | Flat scripts | Clear subsystem ownership across 9 contributors | 2026-12-06 |
| Non-overlapping frontend slice ownership | Single owner for all pages | Parallel velocity across UI, auth/storage, and API wiring | 2026-12-06 |

## Contracts & Interfaces

- Cross-module REST & internal subsystem schemas: [`docs/contracts/api-contract.md`](contracts/api-contract.md)
- Frontend ownership split & handoff boundaries: [`docs/contracts/frontend-split.md`](contracts/frontend-split.md)
- Relational DB schema & ER diagram: [`docs/contracts/db-schema.md`](contracts/db-schema.md)
- Experiment sandbox isolation pattern: [`docs/decisions/sandbox-docker-patterns.md`](decisions/sandbox-docker-patterns.md)

## Open questions

- Final vector DB selection benchmarked by Harmeet (`pgvector` vs `Qdrant` vs `Chroma`) in Week 1
- Final PDF parser stack benchmarked by Lakshnaa (`GROBID`, `PyMuPDF`, `Docling`) in Week 1
- Live progress transport choice by Udarsh (SSE vs WebSocket) in Week 1
