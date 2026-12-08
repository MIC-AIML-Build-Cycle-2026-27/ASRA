"""Unit and integration tests for the ASRA Week 1 RAG prototype."""

from __future__ import annotations

from app.services.rag.chunker import (
    FixedWindowChunker,
    ParagraphChunker,
    SectionAwareChunker,
    normalize_section_category,
)
from app.services.rag.embedder import HashingTFEmbedder
from app.services.rag.evaluate import load_benchmark_queries, load_sample_papers, run_suite
from app.services.rag.models import (
    ChunkRecord,
    PaperParagraph,
    PaperSection,
    PaperTable,
    ParsedPaperDocument,
    RetrievalRequest,
)
from app.services.rag.prototype import RAGPrototype


def _make_sample_doc() -> ParsedPaperDocument:
    return ParsedPaperDocument(
        paper_id="paper-test",
        title="Sparse Attention for Protein Folding",
        abstract="We study sparse attention in long-context protein folding transformers.",
        sections=[
            PaperSection(
                section_id="sec-1",
                heading="1. Introduction",
                level=1,
                paragraphs=[
                    PaperParagraph(
                        paragraph_id="p-1",
                        text="Dense attention scales quadratically with sequence length [1]. "
                        "Protein complexes exceed 4000 residues and hit VRAM limits.",
                        inline_citations=["ref-1"],
                    ),
                ],
            ),
            PaperSection(
                section_id="sec-2",
                heading="2. Methods",
                level=1,
                paragraphs=[
                    PaperParagraph(
                        paragraph_id="p-2",
                        text=(
                            "We introduce block-local axial sparse attention with global anchor tokens. "
                            "Each attention head computes local windows of size 64. "
                            "Cross-chain pairs attend through 16 learned global tokens. "
                            "Gradient checkpointing further reduces peak activation memory [2]."
                        ),
                        inline_citations=["ref-2"],
                    ),
                ],
            ),
        ],
        tables=[
            PaperTable(
                table_id="tbl-1",
                caption="Table 1: Memory and TM-score comparison.",
                markdown="| Model | TM-score | Peak VRAM |\n|---|---|---|\n| SparseFold | 0.84 | 6.2 GB |",
            )
        ],
        metadata={"year": 2025, "doi": "10.1000/test"},
    )


def test_section_aware_chunker_respects_boundaries_and_contract() -> None:
    doc = _make_sample_doc()
    chunker = SectionAwareChunker(target_tokens=30, max_tokens=40, overlap_tokens=8)
    chunks = chunker.chunk_paper(doc, job_id="job-123")

    assert len(chunks) >= 4
    expected_keys = {
        "chunk_id",
        "paper_id",
        "job_id",
        "section_id",
        "section_heading",
        "text",
        "token_count",
        "metadata",
        "embedding",
    }

    for chunk in chunks:
        payload = chunk.to_dict()
        assert set(payload.keys()) == expected_keys
        assert payload["job_id"] == "job-123"
        assert payload["paper_id"] == "paper-test"
        assert payload["chunk_id"].startswith(f"paper-test:{chunk.section_id}:")
        assert len(chunk.metadata["crossed_sections"]) == 1

    sec2_chunks = [c for c in chunks if c.section_id == "sec-2"]
    assert len(sec2_chunks) >= 2
    assert all(c.metadata["section_category"] == "methods" for c in sec2_chunks)
    assert all(c.metadata["inline_citations"] == ["ref-2"] for c in sec2_chunks)
    assert any(c.section_id == "tbl-1" and c.metadata["chunk_type"] == "table" for c in chunks)


def test_fixed_window_exhibits_bleed_while_section_aware_does_not() -> None:
    papers = load_sample_papers()
    assert len(papers) == 3

    fixed_chunks = FixedWindowChunker(window_tokens=160, overlap_tokens=30).chunk_paper(papers[0], "job-1")
    sec_chunks = SectionAwareChunker().chunk_paper(papers[0], "job-1")

    assert any(len(c.metadata["crossed_sections"]) > 1 for c in fixed_chunks)
    assert all(len(c.metadata["crossed_sections"]) == 1 for c in sec_chunks)


def test_paragraph_chunker_and_section_category_normalization() -> None:
    doc = _make_sample_doc()
    chunks = ParagraphChunker().chunk_paper(doc, job_id="job-p")
    assert len(chunks) == 4  # abstract + 2 paragraphs + 1 table
    assert normalize_section_category("3.2 Experimental Setup") == "experiments"
    assert normalize_section_category("4. Ablation Results") == "results"
    assert normalize_section_category("5. Related Work") == "related_work"
    assert normalize_section_category("Appendix Z") == "other"


def test_chunk_record_roundtrip_and_retrieval_filters() -> None:
    papers = load_sample_papers()
    proto = RAGPrototype(
        chunker=SectionAwareChunker(),
        embedder=HashingTFEmbedder(dimension=384),
        retrieval_mode="hybrid_rrf",
    )
    chunks = proto.ingest_papers(papers, job_id="job-alpha")
    assert len(chunks) > 0
    assert all(len(c.embedding) == 384 for c in chunks)

    # Roundtrip check
    roundtrip = ChunkRecord.from_dict(chunks[0].to_dict())
    assert roundtrip.chunk_id == chunks[0].chunk_id
    assert len(roundtrip.embedding) == 384

    # Job isolation: unknown job returns no hits
    empty_hits = proto.retrieve(RetrievalRequest(job_id="other-job", query_text="SciFact", top_k=5))
    assert empty_hits == []

    # Paper filter
    paper_hits = proto.retrieve(
        RetrievalRequest(
            job_id="job-alpha",
            query_text="Natural Questions Exact Match",
            top_k=5,
            paper_ids=["paper-rag-2020"],
        )
    )
    assert paper_hits
    assert all(hit.paper_id == "paper-rag-2020" for hit in paper_hits)
    assert set(paper_hits[0].to_dict().keys()) == {
        "chunk_id",
        "paper_id",
        "section_id",
        "text",
        "score",
        "metadata",
    }

    # Section filter by canonical category
    sec_hits = proto.retrieve(
        RetrievalRequest(
            job_id="job-alpha",
            query_text="What F1 score does VeriSci achieve?",
            top_k=5,
            section_filter="results",
        )
    )
    assert sec_hits
    assert all(hit.metadata["section_category"] == "results" for hit in sec_hits)


def test_sample_papers_benchmark_suite_passes_quality_bar() -> None:
    queries = load_benchmark_queries()
    assert len(queries) == 12

    summary = run_suite(include_hf=False)
    results = {(r.chunker, r.retriever): r for r in summary["results"]}

    sec_hybrid = results[("section_aware", "hybrid_rrf")]
    fixed_hybrid = results[("fixed_window", "hybrid_rrf")]

    assert sec_hybrid.bleed_pct == 0.0
    assert fixed_hybrid.bleed_pct > 50.0
    assert sec_hybrid.recall_at_3 >= 0.9
    assert sec_hybrid.mrr_at_5 >= 0.9
    assert sec_hybrid.mrr_at_5 > fixed_hybrid.mrr_at_5
