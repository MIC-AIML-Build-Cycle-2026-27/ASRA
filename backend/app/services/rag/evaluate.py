"""Week 1 evaluation runner for ASRA RAG chunking, embeddings, and retrieval patterns.

Run from backend/:
    python3 -m app.services.rag.evaluate
    python3 -m app.services.rag.evaluate --include-hf
"""

from __future__ import annotations

import argparse
import json
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.services.rag.chunker import (
    BaseChunker,
    FixedWindowChunker,
    ParagraphChunker,
    SectionAwareChunker,
)
from app.services.rag.embedder import Embedder, HashingTFEmbedder, SentenceTransformerEmbedder
from app.services.rag.models import ParsedPaperDocument, RetrievalRequest
from app.services.rag.prototype import RAGPrototype

SAMPLES_DIR = Path(__file__).resolve().parent / "samples"


@dataclass(frozen=True)
class BenchmarkQuery:
    """Ground-truth evaluation query over the sample papers."""

    query_id: str
    query_text: str
    expected_paper_id: str
    expected_section_ids: list[str]
    section_filter: str | None = None


@dataclass(frozen=True)
class EvaluationResult:
    """Aggregated evaluation metrics for one (chunker, embedder, retriever) config."""

    chunker: str
    embedder: str
    retriever: str
    num_chunks: int
    avg_tokens: float
    bleed_pct: float
    hit_at_1: float
    recall_at_3: float
    recall_at_5: float
    mrr_at_5: float
    ingest_ms: float
    avg_query_ms: float


def load_sample_papers(samples_dir: Path = SAMPLES_DIR) -> list[ParsedPaperDocument]:
    """Load the sample ParsedPaperDocument JSON fixtures."""
    papers: list[ParsedPaperDocument] = []
    for path in sorted(samples_dir.glob("*.json")):
        if path.name == "benchmark_queries.json":
            continue
        raw = json.loads(path.read_text(encoding="utf-8"))
        papers.append(ParsedPaperDocument.from_dict(raw))
    return papers


def load_benchmark_queries(samples_dir: Path = SAMPLES_DIR) -> list[BenchmarkQuery]:
    """Load ground-truth benchmark queries."""
    raw = json.loads((samples_dir / "benchmark_queries.json").read_text(encoding="utf-8"))
    return [
        BenchmarkQuery(
            query_id=item["query_id"],
            query_text=item["query_text"],
            expected_paper_id=item["expected_paper_id"],
            expected_section_ids=list(item["expected_section_ids"]),
            section_filter=item.get("section_filter"),
        )
        for item in raw
    ]


def evaluate_configuration(
    *,
    papers: list[ParsedPaperDocument],
    queries: list[BenchmarkQuery],
    chunker: BaseChunker,
    embedder: Embedder,
    retrieval_mode: str,
    use_section_filter: bool = False,
) -> EvaluationResult:
    """Run ingestion and query evaluation for one configuration."""
    job_id = "eval-job-week1"
    proto = RAGPrototype(
        chunker=chunker,
        embedder=embedder,
        retrieval_mode=retrieval_mode,
        include_context_header=True,
    )

    t0 = time.perf_counter()
    chunks = proto.ingest_papers(papers, job_id=job_id)
    ingest_ms = (time.perf_counter() - t0) * 1000.0

    num_chunks = len(chunks)
    avg_tokens = sum(c.token_count for c in chunks) / max(1, num_chunks)
    bleeding = sum(1 for c in chunks if len(c.metadata.get("crossed_sections", [])) > 1)
    bleed_pct = (bleeding / max(1, num_chunks)) * 100.0

    hit_1 = 0
    hit_3 = 0
    hit_5 = 0
    rr_sum = 0.0
    query_times: list[float] = []

    for q in queries:
        req = RetrievalRequest(
            job_id=job_id,
            query_text=q.query_text,
            top_k=5,
            section_filter=q.section_filter if use_section_filter else None,
        )
        qt0 = time.perf_counter()
        hits = proto.retrieve(req)
        query_times.append((time.perf_counter() - qt0) * 1000.0)

        first_match_rank: int | None = None
        for rank, hit in enumerate(hits, start=1):
            if hit.paper_id == q.expected_paper_id and hit.section_id in q.expected_section_ids:
                first_match_rank = rank
                break

        if first_match_rank is not None:
            if first_match_rank == 1:
                hit_1 += 1
            if first_match_rank <= 3:
                hit_3 += 1
            if first_match_rank <= 5:
                hit_5 += 1
            rr_sum += 1.0 / first_match_rank

    n_q = max(1, len(queries))
    return EvaluationResult(
        chunker=chunker.strategy_name,
        embedder=embedder.model_name,
        retriever=retrieval_mode,
        num_chunks=num_chunks,
        avg_tokens=round(avg_tokens, 1),
        bleed_pct=round(bleed_pct, 1),
        hit_at_1=round(hit_1 / n_q, 3),
        recall_at_3=round(hit_3 / n_q, 3),
        recall_at_5=round(hit_5 / n_q, 3),
        mrr_at_5=round(rr_sum / n_q, 3),
        ingest_ms=round(ingest_ms, 2),
        avg_query_ms=round(sum(query_times) / max(1, len(query_times)), 2),
    )


def format_results_table(results: list[EvaluationResult]) -> str:
    """Format evaluation results as a readable Markdown table."""
    lines = [
        "| Chunker | Embedder | Retriever | Chunks | AvgTok | Bleed% | "
        "Hit@1 | R@3 | R@5 | MRR@5 | Ingest(ms) | Query(ms) |",
        "|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in results:
        lines.append(
            f"| {r.chunker} | {r.embedder} | {r.retriever} | {r.num_chunks} | "
            f"{r.avg_tokens:.1f} | {r.bleed_pct:.1f}% | {r.hit_at_1:.3f} | "
            f"{r.recall_at_3:.3f} | {r.recall_at_5:.3f} | {r.mrr_at_5:.3f} | "
            f"{r.ingest_ms:.1f} | {r.avg_query_ms:.2f} |"
        )
    return "\n".join(lines)


def run_suite(include_hf: bool = False) -> dict[str, Any]:
    """Run the Week 1 comparison suite and return structured results."""
    papers = load_sample_papers()
    queries = load_benchmark_queries()

    hash_embedder = HashingTFEmbedder(dimension=384)
    results: list[EvaluationResult] = []

    # 1. Chunking comparison under Hybrid RRF + HashingTF
    for chunker in (
        FixedWindowChunker(window_tokens=160, overlap_tokens=30),
        ParagraphChunker(),
        SectionAwareChunker(target_tokens=350, max_tokens=450, overlap_tokens=50),
    ):
        results.append(
            evaluate_configuration(
                papers=papers,
                queries=queries,
                chunker=chunker,
                embedder=hash_embedder,
                retrieval_mode="hybrid_rrf",
            )
        )

    # 2. Retrieval pattern comparison under SectionAwareChunker
    sec_chunker = SectionAwareChunker(target_tokens=350, max_tokens=450, overlap_tokens=50)
    for mode in ("bm25", "dense", "hybrid_rrf"):
        results.append(
            evaluate_configuration(
                papers=papers,
                queries=queries,
                chunker=sec_chunker,
                embedder=hash_embedder,
                retrieval_mode=mode,
            )
        )

    # 3. Optional HuggingFace cached embedding model comparison
    if include_hf:
        hf_models: list[Embedder] = [
            SentenceTransformerEmbedder(
                model_name="sentence-transformers/all-MiniLM-L6-v2",
                local_files_only=True,
            ),
            SentenceTransformerEmbedder(
                model_name="BAAI/bge-m3",
                local_files_only=True,
            ),
        ]
        for emb in hf_models:
            # Warm up model weights so ingest_ms reflects pure chunking + embedding latency.
            emb.embed_query("warmup")
            for mode in ("dense", "hybrid_rrf"):
                results.append(
                    evaluate_configuration(
                        papers=papers,
                        queries=queries,
                        chunker=sec_chunker,
                        embedder=emb,
                        retrieval_mode=mode,
                    )
                )

    return {
        "num_papers": len(papers),
        "num_queries": len(queries),
        "results": results,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="ASRA Week 1 RAG evaluation runner")
    parser.add_argument(
        "--include-hf",
        action="store_true",
        help="Also benchmark cached HuggingFace embedding models (all-MiniLM-L6-v2, BAAI/bge-m3).",
    )
    args = parser.parse_args()
    summary = run_suite(include_hf=args.include_hf)
    print(f"Evaluated {summary['num_papers']} papers, {summary['num_queries']} queries:\n")
    print(format_results_table(summary["results"]))


if __name__ == "__main__":
    main()
