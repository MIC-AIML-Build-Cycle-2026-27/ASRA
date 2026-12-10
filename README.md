# ASRA

**Autonomous Scientific Research Agent**

> An AI research agent that can find papers, analyse evidence, identify research gaps, validate claims, and run experiments in a controlled environment.

Part of the [MIC AIML Build Cycle 2026-27](https://github.com/MIC-AIML-Build-Cycle-2026-27), the AIML Department's project cycle at Microsoft Innovation Club.

| | |
|---|---|
| **Project** | 2 |
| **Status** | Foundation (Week 1: Dec 4 – Dec 10, 2026) |
| **Current milestone** | Review 2 — MVP (20 – 24 Dec 2026) |
| **Project Leads** | `@Anasarfeen123`, `@udarshcodes` |
| **Project board** | [Team board](https://github.com/orgs/MIC-AIML-Build-Cycle-2026-27/projects/2) (org members) |
| **Handbook** | [build-cycle-handbook](https://github.com/MIC-AIML-Build-Cycle-2026-27/build-cycle-handbook) |

---

## Overview

ASRA (Autonomous Scientific Research Agent) is Team 2's end-to-end AI research workflow built under the Microsoft Innovation Club VIT Chennai AIML Build Cycle. Given a research question, ASRA discovers relevant academic literature, parses full-text PDFs into structured representations, retrieves grounded evidence via RAG, detects research gaps, formulates hypotheses, validates claims and experiments through two Critic stages, executes reproducible experiment code inside an isolated Docker sandbox, and compiles a structured, citation-backed final output.

## Problem Statement

Researchers, R&D teams, and students spend substantial manual effort stitching together paper search, PDF reading, citation checking, gap identification, and baseline code reproduction across disconnected tools. Existing LLM assistants often hallucinate citations or generate unverified claims without running reproducible checks against actual code and data.

## Objective

Build an integrated, traceable research workflow from research question to final report — combining multi-source academic discovery, structured document intelligence, citation-aware RAG, persistent Research Memory, multi-stage Critic validation, and isolated Docker experiment execution.

## Proposed Solution

ASRA separates the user-facing workflow (`frontend/`) from modular backend services (`backend/`):
- **FastAPI Gateway** orchestrates asynchronous research jobs across **Discovery**, **Analysis**, **Experiment**, and **Critic** services.
- **Discovery, Analysis, and Experiment** share a persistent **Research Memory** layer (PostgreSQL, vector search, Supabase Storage, and Knowledge Graph/claim store), while **Critic** runs as an independent two-stage validation gate (`revise` / `accept`).
- **Docker Sandbox** executes all generated or cloned reproduction code with network disabled by default and strict resource/timeout limits.

## Architecture

A React frontend talks to a FastAPI gateway, which routes requests to four services (Discovery, Analysis, Experiment, Critic). The services share a Research Memory layer (PostgreSQL + pgvector, object storage, knowledge graph).

More detail and diagrams: [`docs/architecture.md`](docs/architecture.md)


## Key Features

- Discovery: query planning and multi-source paper search (Semantic Scholar, arXiv, Crossref)
- Analysis: PDF/text extraction, RAG evidence retrieval, literature synthesis, research gap detection
- Experiment: hypothesis-driven experiments run safely in a Docker sandbox
- Critic: two-stage validation of hypotheses and results, with revise/accept loops


## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React / Next.js |
| Backend | Python, FastAPI |
| LLM | Llama 3 |
| Agent framework | CrewAI |
| Academic APIs | Semantic Scholar, arXiv, Crossref |
| Document parsing | PyMuPDF, Docling |
| RAG / Vector DB | Embeddings + pgvector |
| Experiment sandbox | Docker |
| Database | PostgreSQL |
| Analysis | NumPy, Pandas, Matplotlib |
| Storage / Auth | Supabase Storage, Supabase Auth |
| Deployment | AWS / Vercel |


## Repository Structure

```
.
├── .github/          # Issue templates, PR template, CI workflow, CODEOWNERS
├── frontend/         # Next.js web app (UI, auth flow, API client, storage views)
├── backend/          # Python FastAPI gateway and modular research services
├── infra/            # Dockerfiles, local compose, staging/prod deployment configs
├── docs/             # Architecture, API contracts, weekly updates, review material
├── tests/            # Cross-system / integration tests
├── CONTRIBUTING.md   # How to contribute
├── SECURITY.md       # Secrets and security reporting
└── README.md
```

Update this tree as the project grows. See the [handbook](https://github.com/MIC-AIML-Build-Cycle-2026-27/build-cycle-handbook/blob/main/docs/development-workflow.md#adapting-the-repository-structure) for guidance.

## Getting Started

### Prerequisites

- Node.js 22+ (frontend)
- Python 3.12+ (backend)
- Docker (sandbox & local services)

### Installation

```bash
git clone https://github.com/MIC-AIML-Build-Cycle-2026-27/ASRA.git
cd ASRA

# Frontend
cd frontend
npm install
npm run dev
```

Copy `.env.example` to `.env` (backend) or `frontend/.env.local` (frontend) and fill in your own values. Never commit `.env` files.

## Usage

TBD. How to run the project and a minimal example of it working.

## Development Workflow

1. Pick or create an issue on the project board.
2. Create a branch from `main`: `feature/<name>`, `fix/<name>`, `research/<name>`, `experiment/<name>` or `docs/<name>`.
3. Commit small, focused changes.
4. Open a pull request linked to the issue.
5. Get at least one review and passing CI, then merge.

Full details are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Testing

TBD. How to run the tests, for example:

```bash
# TBD: test command
```

## Evaluation

TBD. How the team measures whether the system works: datasets, metrics, baselines and how to reproduce the results. Define metrics before claiming results.

## Current Progress

| Area | Status | Notes |
|---|---|---|
| Architecture / setup | In progress | Repo layout, branch protection & API contracts drafted (Week 1) |
| Frontend auth UI | In progress | Auth pages scaffolded in `frontend/app/(auth)/`; Supabase wiring in Week 2 |
| Backend & schemas | In progress | `backend/` module layout ready; FastAPI & DB schemas in Week 1 |
| Core workflow | Not started | Target: connected end-to-end run in Week 3 (Dec 18 – Dec 24) |
| Testing & evaluation | Not started | 20+ papers/queries validation planned for Week 5 |
| Documentation | In progress | Architecture, API contract & frontend split documented in `docs/` |

## Build Cycle Milestones

### 5-Week Execution Plan (Dec 4, 2026 – Jan 7, 2027)

- **Week 1 (Dec 4 – Dec 10) — Setup & Foundations:** Repo structure, issue board, DB/vector schemas, parser JSON format, API contracts, frontend split.
- **Week 2 (Dec 11 – Dec 17) — Core Components v1:** Search APIs, parser, RAG, agent v1, Docker sandbox v1, auth/storage, UI with mock data.
- **Week 3 (Dec 18 – Dec 24) — End-to-End Integration (Review 2 / MVP):** Connected run from research query to initial cited output.
- **Week 4 (Dec 25 – Dec 31) — Verification & Reproduction:** Claim/citation verification + sandbox execution end-to-end; staging deploy.
- **Week 5 (Jan 1 – Jan 7) — Testing, Polish & Demo:** Tested on 20+ papers/queries, documentation complete, demo script ready.

### Review 1 (31 Oct – 3 Nov 2026): Foundation + Proof of Concept

- [x] Architecture and repository set up
- [ ] Core modules started
- [ ] Working proof of concept demonstrating the main idea

### Review 2 (20 – 24 Dec 2026): MVP

- [ ] Main components connected
- [ ] Core workflow working end-to-end
- [ ] Initial testing / evaluation / results

### Final Review (25 – 29 Jan 2027): Complete Project + Evaluation + Demo

Final completion deadline: **30 January 2027**

- [ ] Complete working system
- [ ] Testing
- [ ] Evaluation
- [ ] Documentation
- [ ] Deployment (where applicable)
- [ ] Final demonstration

## Roadmap

`Foundation (Week 1) → Core Components v1 (Week 2) → End-to-End Integration (Week 3) → Verification & Reproduction (Week 4) → Testing, Polish & Demo (Week 5)`

## Team

| Name | GitHub | Responsibility |
|---|---|---|
| Anas Arfeen | `@Anasarfeen123` | Project Lead — Platform Infrastructure, Storage, Auth, Deployment, Frontend auth/storage screens |
| Udarsh Goyal | `@udarshcodes` | Project Lead — Backend / API Gateway, Auth, Deployment, Frontend API client & live progress |
| Pradosh | `@PRODHOSH` | Frontend Lead — UI framework, wireframes, research workflow & report views |
| Amrit Ojha | `@ojhaamrit098-rgb` | LLM + Agent Framework, Claim/Citation Chain & Critic |
| Alok Singh Chauhan | `@ALOK-SINGH-CHAUHAN` | RAG Pipeline, Embeddings & Citation-Aware Retrieval |
| R Sanjay | `@DarkMaker24` | Academic Research APIs (arXiv, Semantic Scholar, OpenAlex, Crossref) |
| Lakshnaa | `@lakshhnaa` | Document Intelligence & PDF-to-JSON Parsing |
| Pranav Kaushik | `@Pranavcodes24x7` | Experiment Sandbox (Docker) & Relational DB Schema |
| Harmeet Singh | `@HarmeetCodes` | Vector Database & Relational DB Migrations |

## Project Leads

| Name | GitHub |
|---|---|
| Anas Arfeen | `@Anasarfeen123` |
| Udarsh Goyal | `@udarshcodes` |

## Documentation

- [`docs/`](docs/): project documentation
- [`docs/architecture.md`](docs/architecture.md): system design
- [`docs/contracts/api-contract.md`](docs/contracts/api-contract.md): cross-module API contract & frozen schemas
- [`docs/contracts/frontend-split.md`](docs/contracts/frontend-split.md): frontend ownership split
- [`docs/contracts/db-schema.md`](docs/contracts/db-schema.md): relational DB schema (Week 1 draft)
- [`docs/decisions/sandbox-docker-patterns.md`](docs/decisions/sandbox-docker-patterns.md): Docker sandbox isolation pattern
- [`docs/updates/`](docs/updates/): weekly updates
- [Build Cycle Handbook](https://github.com/MIC-AIML-Build-Cycle-2026-27/build-cycle-handbook): department-wide guidelines

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening your first pull request. Never commit secrets. See [SECURITY.md](SECURITY.md).

## License

TBD. See [LICENSE](LICENSE).
