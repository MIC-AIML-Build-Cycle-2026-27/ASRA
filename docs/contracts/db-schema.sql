-- =============================================================================
-- ASRA — Relational DB schema (Week 1 draft, PostgreSQL 15+ / Supabase)
-- Authors: Pranav Kaushik (@Pranavcodes24x7) & Harmeet Singh (@HarmeetCodes)
-- Issue: #10 (Pranav), #11 (Harmeet)
--
-- Reference DDL for the Week 2 migrations (#20, Harmeet). Field names follow
-- docs/contracts/api-contract.md so API payloads map 1:1 onto rows.
-- Explanation and ER diagram: docs/contracts/db-schema.md
--
-- Vector store is deliberately NOT defined here: chunks/embeddings live in the
-- vector DB chosen in #11. Rows reference chunks only by `chunk_id` (text).
-- =============================================================================

-- gen_random_uuid() is built in from PostgreSQL 13 onward.

-- -----------------------------------------------------------------------------
-- Enums (values mirror the API contract)
-- -----------------------------------------------------------------------------
CREATE TYPE job_status AS ENUM (
    'queued', 'discovering', 'analyzing', 'validating_hypothesis',
    'experimenting', 'validating_results', 'completed', 'failed'
);

CREATE TYPE paper_source AS ENUM (
    'arxiv', 'semantic_scholar', 'crossref', 'openalex', 'upload'
);

CREATE TYPE parse_status AS ENUM ('pending', 'parsed', 'failed');

CREATE TYPE claim_verification_status AS ENUM (
    'pending', 'verified', 'unverified', 'refuted'
);

CREATE TYPE evidence_stance AS ENUM ('supports', 'refutes', 'neutral');

CREATE TYPE critic_stage AS ENUM ('stage_1_hypothesis', 'stage_2_results');

CREATE TYPE critic_verdict AS ENUM ('accept', 'revise');

CREATE TYPE sandbox_run_status AS ENUM (
    'queued', 'running', 'succeeded', 'failed', 'timed_out', 'cancelled'
);

CREATE TYPE artifact_kind AS ENUM (
    'report_markdown', 'notebook', 'chart', 'sandbox_output', 'other'
);

-- -----------------------------------------------------------------------------
-- updated_at helper
-- -----------------------------------------------------------------------------
CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. users — profile row per Supabase Auth user (no passwords stored here)
-- -----------------------------------------------------------------------------
CREATE TABLE users (
    id            uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    email         text NOT NULL,
    display_name  text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. research_jobs — one row per submitted research query (async job)
-- -----------------------------------------------------------------------------
CREATE TABLE research_jobs (
    id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                   uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    query                     text NOT NULL CHECK (length(trim(query)) > 0),
    max_papers                integer NOT NULL DEFAULT 10 CHECK (max_papers BETWEEN 1 AND 100),
    run_experiments           boolean NOT NULL DEFAULT true,
    status                    job_status NOT NULL DEFAULT 'queued',
    progress_pct              smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
    current_step              text,
    critic_stage_1_iterations integer NOT NULL DEFAULT 0 CHECK (critic_stage_1_iterations >= 0),
    critic_stage_2_iterations integer NOT NULL DEFAULT 0 CHECK (critic_stage_2_iterations >= 0),
    error_message             text,
    created_at                timestamptz NOT NULL DEFAULT now(),
    updated_at                timestamptz NOT NULL DEFAULT now(),
    completed_at              timestamptz,
    CONSTRAINT failed_jobs_have_error
        CHECK (status <> 'failed' OR error_message IS NOT NULL)
);
CREATE INDEX research_jobs_user_created_idx ON research_jobs (user_id, created_at DESC);
CREATE INDEX research_jobs_active_status_idx ON research_jobs (status)
    WHERE status NOT IN ('completed', 'failed');

-- -----------------------------------------------------------------------------
-- 3. papers — global, de-duplicated paper catalogue (UnifiedPaperMetadata)
--    A paper is parsed once and reused across jobs, so parse state lives here.
--    User uploads are papers with source = 'upload' (paper_upload_id = papers.id).
-- -----------------------------------------------------------------------------
CREATE TABLE papers (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    doi               text,
    arxiv_id          text,
    source            paper_source NOT NULL,
    title             text NOT NULL,
    authors           text[] NOT NULL DEFAULT '{}',
    year              smallint CHECK (year BETWEEN 1600 AND 2100),
    venue             text,
    abstract          text,
    pdf_url           text,
    code_repo_url     text,
    citation_count    integer CHECK (citation_count >= 0),
    raw_pdf_path      text,   -- raw-pdfs bucket
    parsed_json_path  text,   -- parsed-json bucket (ParsedPaperDocument)
    parse_status      parse_status NOT NULL DEFAULT 'pending',
    parse_error       text,
    uploaded_by       uuid REFERENCES users (id) ON DELETE SET NULL,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);
-- DOIs are case-insensitive; unique indexes allow many NULLs.
CREATE UNIQUE INDEX papers_doi_uidx      ON papers (lower(doi)) WHERE doi IS NOT NULL;
CREATE UNIQUE INDEX papers_arxiv_id_uidx ON papers (arxiv_id)   WHERE arxiv_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. job_papers — which papers each job used (many-to-many)
-- -----------------------------------------------------------------------------
CREATE TABLE job_papers (
    job_id           uuid NOT NULL REFERENCES research_jobs (id) ON DELETE CASCADE,
    paper_id         uuid NOT NULL REFERENCES papers (id) ON DELETE RESTRICT,
    rank             integer CHECK (rank >= 1),
    relevance_score  real,
    discovered_via   paper_source NOT NULL,
    added_at         timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (job_id, paper_id)
);
CREATE INDEX job_papers_paper_idx ON job_papers (paper_id);

-- -----------------------------------------------------------------------------
-- 5. claims — claims extracted/generated for a job
--    verification_status/confidence = latest verdict (history in claim_verifications)
-- -----------------------------------------------------------------------------
CREATE TABLE claims (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id               uuid NOT NULL REFERENCES research_jobs (id) ON DELETE CASCADE,
    text                 text NOT NULL,
    source_paper_id      uuid REFERENCES papers (id) ON DELETE SET NULL,
    verification_status  claim_verification_status NOT NULL DEFAULT 'pending',
    confidence           real CHECK (confidence BETWEEN 0 AND 1),
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX claims_job_idx ON claims (job_id);

-- -----------------------------------------------------------------------------
-- 6. claim_verifications — every verification attempt (history)
-- -----------------------------------------------------------------------------
CREATE TABLE claim_verifications (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id     uuid NOT NULL REFERENCES claims (id) ON DELETE CASCADE,
    verdict      claim_verification_status NOT NULL CHECK (verdict <> 'pending'),
    confidence   real CHECK (confidence BETWEEN 0 AND 1),
    rationale    text,
    verifier     text,          -- agent/model version, e.g. "critic-v1/llama3-8b"
    verified_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX claim_verifications_claim_idx ON claim_verifications (claim_id, verified_at DESC);

-- -----------------------------------------------------------------------------
-- 7. claim_evidence — passages backing a verification (report `claims[].evidence`)
-- -----------------------------------------------------------------------------
CREATE TABLE claim_evidence (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    verification_id  uuid NOT NULL REFERENCES claim_verifications (id) ON DELETE CASCADE,
    paper_id         uuid NOT NULL REFERENCES papers (id) ON DELETE CASCADE,
    section_id       text,
    paragraph_id     text,
    chunk_id         text,      -- id in the vector DB, e.g. "paper-1:sec-1:0"
    quote            text NOT NULL,
    citation_key     text,
    stance           evidence_stance NOT NULL DEFAULT 'supports',
    score            real
);
CREATE INDEX claim_evidence_verification_idx ON claim_evidence (verification_id);

-- -----------------------------------------------------------------------------
-- 8. critic_reports — Critic Stage 1 / Stage 2 verdicts per iteration (CriticReport)
-- -----------------------------------------------------------------------------
CREATE TABLE critic_reports (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id                 uuid NOT NULL REFERENCES research_jobs (id) ON DELETE CASCADE,
    stage                  critic_stage NOT NULL,
    iteration              integer NOT NULL CHECK (iteration >= 1),
    verdict                critic_verdict NOT NULL,
    score                  real CHECK (score BETWEEN 0 AND 1),
    issues                 jsonb NOT NULL DEFAULT '[]'::jsonb,
    revision_instructions  text,
    checked_at             timestamptz NOT NULL DEFAULT now(),
    UNIQUE (job_id, stage, iteration),
    CONSTRAINT revise_needs_instructions
        CHECK (verdict <> 'revise' OR revision_instructions IS NOT NULL)
);

-- -----------------------------------------------------------------------------
-- 9. sandbox_runs — one Docker sandbox execution (SandboxRunRequest + Result)
--    id = run_id. Full stdout/stderr go to storage; tails kept for the UI.
-- -----------------------------------------------------------------------------
CREATE TABLE sandbox_runs (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id             uuid NOT NULL REFERENCES research_jobs (id) ON DELETE CASCADE,
    status             sandbox_run_status NOT NULL DEFAULT 'queued',
    -- request
    repo_url           text,
    repo_commit        text,
    entrypoint_script  text NOT NULL,
    files_manifest     jsonb NOT NULL DEFAULT '{}'::jsonb,  -- {filename: sha256}; contents in storage
    base_image         text NOT NULL DEFAULT 'asra-sandbox:py3.12',
    timeout_seconds    integer NOT NULL DEFAULT 120  CHECK (timeout_seconds BETWEEN 1 AND 3600),
    memory_limit_mb    integer NOT NULL DEFAULT 2048 CHECK (memory_limit_mb BETWEEN 64 AND 16384),
    cpu_limit          real    NOT NULL DEFAULT 1.0  CHECK (cpu_limit > 0 AND cpu_limit <= 8),
    allow_network      boolean NOT NULL DEFAULT false,
    -- result
    exit_code          integer,
    timed_out          boolean NOT NULL DEFAULT false,
    duration_ms        integer CHECK (duration_ms >= 0),
    stdout_tail        text,
    stderr_tail        text,
    stdout_path        text,    -- sandbox-artifacts bucket
    stderr_path        text,
    metrics            jsonb NOT NULL DEFAULT '{}'::jsonb,
    error_message      text,
    created_at         timestamptz NOT NULL DEFAULT now(),
    started_at         timestamptz,
    finished_at        timestamptz,
    UNIQUE (job_id, id),
    CONSTRAINT finished_after_started
        CHECK (finished_at IS NULL OR started_at IS NULL OR finished_at >= started_at),
    CONSTRAINT timed_out_status
        CHECK (NOT timed_out OR status = 'timed_out')
);
CREATE INDEX sandbox_runs_job_idx ON sandbox_runs (job_id, created_at DESC);
CREATE INDEX sandbox_runs_active_idx ON sandbox_runs (status) WHERE status IN ('queued', 'running');

-- -----------------------------------------------------------------------------
-- 10. artifacts — downloadable files (report `artifacts[]`, storage download API)
-- -----------------------------------------------------------------------------
CREATE TABLE artifacts (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id          uuid NOT NULL REFERENCES research_jobs (id) ON DELETE CASCADE,
    sandbox_run_id  uuid,
    kind            artifact_kind NOT NULL,
    filename        text NOT NULL,
    storage_bucket  text NOT NULL CHECK (storage_bucket IN ('sandbox-artifacts', 'final-reports')),
    storage_path    text NOT NULL,
    content_type    text,
    size_bytes      bigint CHECK (size_bytes >= 0),
    created_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (storage_bucket, storage_path),
    FOREIGN KEY (job_id, sandbox_run_id) REFERENCES sandbox_runs (job_id, id)
        ON DELETE SET NULL (sandbox_run_id)
);
CREATE INDEX artifacts_job_idx ON artifacts (job_id);

-- -----------------------------------------------------------------------------
-- updated_at triggers
-- -----------------------------------------------------------------------------
CREATE TRIGGER users_updated_at         BEFORE UPDATE ON users         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER research_jobs_updated_at BEFORE UPDATE ON research_jobs FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER papers_updated_at        BEFORE UPDATE ON papers        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER claims_updated_at        BEFORE UPDATE ON claims        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
