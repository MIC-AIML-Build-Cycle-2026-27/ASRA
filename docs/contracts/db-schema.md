# Relational DB Schema (Week 1 Draft)

> **Authors:** Pranav Kaushik (`@Pranavcodes24x7`) & Harmeet Singh (`@HarmeetCodes`)  
> **Issues:** #10 (Pranav), #11 (Harmeet) · **Feeds into:** #20 (migrations, Harmeet), #19 / #28 (sandbox, Pranav)  
> **Status:** Draft for Week 1 sign-off (Dec 4 – Dec 10, 2026)  
> **DDL:** [`db-schema.sql`](db-schema.sql) (PostgreSQL 15+ / Supabase)

This schema stores ASRA's **Research Memory** in relational form: users, research jobs, papers, claims and their verification history, Critic verdicts, sandbox runs, and downloadable artifacts. Column names follow [`api-contract.md`](api-contract.md), so API payloads map directly onto rows.

It starts from Harmeet's 7-table proposal (`users`, `research_jobs`, `papers`, `job_papers`, `claims`, `claim_verifications`, `sandbox_runs`) and adds three tables the API contract needs: `claim_evidence`, `critic_reports` and `artifacts`.

---

## 1. ER diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| USERS : "profile"
    USERS ||--o{ RESEARCH_JOBS : submits
    USERS ||--o{ PAPERS : "uploads (optional)"
    RESEARCH_JOBS ||--o{ JOB_PAPERS : uses
    PAPERS ||--o{ JOB_PAPERS : "appears in"
    RESEARCH_JOBS ||--o{ CLAIMS : produces
    PAPERS |o--o{ CLAIMS : "source of"
    CLAIMS ||--o{ CLAIM_VERIFICATIONS : "verified by"
    CLAIM_VERIFICATIONS ||--o{ CLAIM_EVIDENCE : "backed by"
    PAPERS ||--o{ CLAIM_EVIDENCE : cited
    RESEARCH_JOBS ||--o{ CRITIC_REPORTS : "judged by"
    RESEARCH_JOBS ||--o{ SANDBOX_RUNS : executes
    RESEARCH_JOBS ||--o{ ARTIFACTS : outputs
    SANDBOX_RUNS |o--o{ ARTIFACTS : generates
```

## 2. Tables

| # | Table | One row per | Maps to (API contract) | Key relationships |
|---|---|---|---|---|
| 1 | `users` | Supabase Auth user | `Authorization` JWT `sub` | `id` → `auth.users.id` (cascade) |
| 2 | `research_jobs` | submitted research query | §3.2–3.4 job + status | `user_id` → `users` (cascade) |
| 3 | `papers` | unique paper (global) | §4.1 `UnifiedPaperMetadata`, §3.7 upload | `uploaded_by` → `users` (set null) |
| 4 | `job_papers` | paper used by a job | §3.5 papers for a job | PK (`job_id`, `paper_id`) |
| 5 | `claims` | claim in a job | §3.6 `claims[]` | `job_id` → `research_jobs` (cascade) |
| 6 | `claim_verifications` | verification attempt | history behind `verification_status` | `claim_id` → `claims` (cascade) |
| 7 | `claim_evidence` | evidence passage | §3.6 `claims[].evidence[]` | → `claim_verifications`, → `papers` |
| 8 | `critic_reports` | Critic verdict per stage/iteration | §4.4 `CriticReport` | unique (`job_id`, `stage`, `iteration`) |
| 9 | `sandbox_runs` | Docker sandbox execution | §4.5 `SandboxRunRequest` + `SandboxRunResult` | `job_id` → `research_jobs` (cascade) |
| 10 | `artifacts` | downloadable file | §3.6 `artifacts[]`, §3.7 download | → `research_jobs`, optional run belonging to the same job (cleared on run deletion) |

## 3. Design decisions

| Decision | Why |
|---|---|
| `users` is a **profile table keyed to `auth.users(id)`** | Supabase Auth owns credentials. We never store passwords. Deleting the auth user cascades to all of their jobs. |
| **Papers are global and de-duplicated** (unique on `lower(doi)` and on `arxiv_id`) | The same paper shows up across many jobs (the reason for `job_papers`). This way we download and parse it once. |
| `parse_status` lives on `papers`, not `job_papers` | Parsing is a property of the PDF, not of the job. §3.5 reads it by joining through `job_papers`. |
| Uploads are `papers` with `source = 'upload'` | The upload handler sets `uploaded_by` from the authenticated user. When a job references `paper_upload_id`, the gateway checks ownership before linking the upload. Account deletion clears `uploaded_by`. Rows with a cleared owner are ineligible for new jobs. Discovery reuse applies to public source papers. |
| `claims.verification_status` holds the **latest** verdict; `claim_verifications` holds the **history** | The report reads one row per claim. The Critic loop can re-verify without losing earlier attempts. |
| Evidence hangs off a **verification**, not the claim | Each attempt keeps the exact passages it relied on, which is what makes the report traceable. |
| `chunk_id` is plain `text` with **no foreign key** | Chunks live in the vector DB (choice in #11). The relational schema works with either pgvector or Qdrant. If pgvector is chosen, a `chunks` table can be added later without changing anything here. |
| `sandbox_runs.id` **is** the contract's `run_id` | One row covers both the request (limits, entrypoint) and the result (exit code, metrics). Full stdout/stderr go to the `sandbox-artifacts` bucket; the table keeps short tails for the UI. |
| Enums mirror contract values | Out-of-contract states (e.g. a misspelled job status) are rejected at the DB level. New values can be added with `ALTER TYPE … ADD VALUE` after telling the group. |
| CHECK constraints for invariants | Failed jobs must have an `error_message`. A `revise` verdict must have instructions. `timed_out` implies status `timed_out`. |

## 4. Validation

The DDL was run on PostgreSQL 16 (with a stub `auth.users` table standing in for Supabase) and smoke-tested:

- One valid row was inserted into every table.
- The original smoke test rejected a duplicate DOI in different case, a failed job with no error, a `revise` verdict with no instructions, an inconsistent `timed_out`, and a `pending` verdict in history.
- The `updated_at` trigger fires on update.
- Deleting the auth user cascades jobs, claims, evidence, runs and artifacts. Paper rows are kept and their uploader reference is cleared. Cleanup of private objects in storage belongs to the account deletion workflow.
- A PostgreSQL 16 regression check verified that account deletion succeeds when the user has an upload linked to a job, a cross-job artifact reference is rejected, and deleting a run clears the artifact's run reference while keeping the artifact with its job.

## 5. Open questions (for sign-off)

1. **Claim verification values:** `pending | verified | unverified | refuted`. @ojhaamrit098-rgb to confirm against the Critic design (#50).
2. **Job event log:** should SSE/WebSocket progress (§3.4) be replayable? If yes, add a small `job_events` table (Udarsh).
3. **Row Level Security:** enable RLS on user-owned tables (`research_jobs` and children) if the frontend ever queries Supabase directly. If only the backend (service role) touches the DB, RLS is optional (Anas).
