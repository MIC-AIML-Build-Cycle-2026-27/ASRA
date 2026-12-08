"""Chunking strategies for ParsedPaperDocument -> ChunkRecord.

Implements:
- SectionAwareChunker (recommended ASRA default): preserves section boundaries,
  sentence-level splitting for long paragraphs, intra-section overlap, and full
  inline-citation / paragraph-ID provenance.
- ParagraphChunker: baseline one-paragraph-per-chunk strategy.
- FixedWindowChunker: baseline fixed-token sliding window across flattened text
  (used in Week 1 evaluation to measure cross-section bleed).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Protocol

from app.services.rag.models import ChunkRecord, PaperParagraph, ParsedPaperDocument

_TOKEN_RE = re.compile(r"\w+|[^\w\s]")
_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9\[(])")

_SECTION_CATEGORY_RULES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("abstract", ("abstract",)),
    ("introduction", ("introduction", "background", "overview", "motivation")),
    ("related_work", ("related work", "prior work", "literature", "preliminaries")),
    (
        "methods",
        ("method", "methodology", "approach", "architecture", "framework", "model", "system", "algorithm"),
    ),
    ("results", ("result", "ablation", "finding", "performance", "comparison")),
    ("experiments", ("experiment", "setup", "implementation", "dataset", "benchmark", "evaluation")),
    ("discussion", ("discussion", "limitation", "broader impact")),
    ("conclusion", ("conclusion", "future work", "summary")),
)


def count_tokens(text: str) -> int:
    """Deterministic, zero-network subword/punctuation token estimator."""
    if not text or not text.strip():
        return 0
    return len(_TOKEN_RE.findall(text))


def split_sentences(text: str) -> list[str]:
    """Split prose into sentences while avoiding common numeric/citation breaks."""
    cleaned = " ".join(text.split())
    if not cleaned:
        return []
    parts = _SENTENCE_SPLIT_RE.split(cleaned)
    return [part.strip() for part in parts if part.strip()]


def normalize_section_category(heading: str) -> str:
    """Map an arbitrary numbered section heading to a canonical ASRA category."""
    lowered = heading.lower()
    for category, keywords in _SECTION_CATEGORY_RULES:
        if any(keyword in lowered for keyword in keywords):
            return category
    return "other"


def format_embedding_text(record: ChunkRecord, paper_title: str) -> str:
    """Prepend lightweight paper & section context for embedding generation.

    Keeps ChunkRecord.text clean for exact quote verification while giving dense
    and lexical retrievers section-level disambiguation.
    """
    return f"[{paper_title} | {record.section_heading}]\n{record.text}"


class BaseChunker(Protocol):
    """Protocol shared by all chunking strategies."""

    strategy_name: str

    def chunk_paper(self, paper: ParsedPaperDocument, job_id: str) -> list[ChunkRecord]:
        """Convert a ParsedPaperDocument into a list of ChunkRecords."""


@dataclass
class SectionAwareChunker:
    """Section-aware hierarchical chunker tailored for academic papers."""

    target_tokens: int = 350
    max_tokens: int = 450
    overlap_tokens: int = 50
    include_abstract: bool = True
    include_tables: bool = True
    include_code_snippets: bool = True
    strategy_name: str = "section_aware"

    def chunk_paper(self, paper: ParsedPaperDocument, job_id: str) -> list[ChunkRecord]:
        if self.target_tokens <= 0 or self.max_tokens < self.target_tokens:
            raise ValueError("Require 0 < target_tokens <= max_tokens")

        records: list[ChunkRecord] = []
        base_meta = _base_paper_metadata(paper)

        if self.include_abstract and paper.abstract.strip():
            records.extend(
                self._chunk_text_unit(
                    paper=paper,
                    job_id=job_id,
                    section_id="abstract",
                    section_heading="Abstract",
                    section_level=1,
                    section_category="abstract",
                    chunk_type="abstract",
                    paragraphs=[
                        PaperParagraph(
                            paragraph_id="abstract-0",
                            text=paper.abstract.strip(),
                            inline_citations=[],
                        )
                    ],
                    base_meta=base_meta,
                )
            )

        for section in paper.sections:
            if not section.paragraphs:
                continue
            category = normalize_section_category(section.heading)
            records.extend(
                self._chunk_text_unit(
                    paper=paper,
                    job_id=job_id,
                    section_id=section.section_id,
                    section_heading=section.heading,
                    section_level=section.level,
                    section_category=category,
                    chunk_type="prose",
                    paragraphs=section.paragraphs,
                    base_meta=base_meta,
                )
            )

        if self.include_tables:
            for table in paper.tables:
                table_text = f"{table.caption}\n{table.markdown}".strip()
                if not table_text:
                    continue
                records.append(
                    ChunkRecord(
                        chunk_id=f"{paper.paper_id}:{table.table_id}:0",
                        paper_id=paper.paper_id,
                        job_id=job_id,
                        section_id=table.table_id,
                        section_heading=table.caption or f"Table {table.table_id}",
                        text=table_text,
                        token_count=count_tokens(table_text),
                        metadata={
                            **base_meta,
                            "section_category": "table",
                            "section_level": 2,
                            "chunk_type": "table",
                            "paragraph_ids": [],
                            "inline_citations": [],
                            "crossed_sections": [table.table_id],
                            "chunking_strategy": self.strategy_name,
                        },
                    )
                )

        if self.include_code_snippets:
            for snippet in paper.code_snippets:
                code_text = snippet.content.strip()
                if not code_text:
                    continue
                heading = f"Code ({snippet.language})"
                records.append(
                    ChunkRecord(
                        chunk_id=f"{paper.paper_id}:{snippet.snippet_id}:0",
                        paper_id=paper.paper_id,
                        job_id=job_id,
                        section_id=snippet.snippet_id,
                        section_heading=heading,
                        text=code_text,
                        token_count=count_tokens(code_text),
                        metadata={
                            **base_meta,
                            "section_category": "code",
                            "section_level": 2,
                            "chunk_type": "code",
                            "language": snippet.language,
                            "paragraph_ids": [],
                            "inline_citations": [],
                            "crossed_sections": [snippet.snippet_id],
                            "chunking_strategy": self.strategy_name,
                        },
                    )
                )

        return records

    def _chunk_text_unit(
        self,
        *,
        paper: ParsedPaperDocument,
        job_id: str,
        section_id: str,
        section_heading: str,
        section_level: int,
        section_category: str,
        chunk_type: str,
        paragraphs: list[PaperParagraph],
        base_meta: dict,
    ) -> list[ChunkRecord]:
        # Expand paragraphs into sentence/paragraph segments while retaining provenance.
        segments: list[tuple[str, str, list[str]]] = []
        for para in paragraphs:
            text = " ".join(para.text.split())
            if not text:
                continue
            if count_tokens(text) <= self.max_tokens:
                segments.append((para.paragraph_id, text, list(para.inline_citations)))
            else:
                for sent in split_sentences(text):
                    segments.append((para.paragraph_id, sent, list(para.inline_citations)))

        if not segments:
            return []

        chunks: list[ChunkRecord] = []
        buffer: list[tuple[str, str, list[str]]] = []
        buffer_tokens = 0
        chunk_index = 0

        def flush_buffer() -> None:
            nonlocal chunk_index
            if not buffer:
                return
            joined_text = " ".join(seg[1] for seg in buffer)
            para_ids = _ordered_unique([seg[0] for seg in buffer])
            citations = _ordered_unique([cit for seg in buffer for cit in seg[2]])
            chunks.append(
                ChunkRecord(
                    chunk_id=f"{paper.paper_id}:{section_id}:{chunk_index}",
                    paper_id=paper.paper_id,
                    job_id=job_id,
                    section_id=section_id,
                    section_heading=section_heading,
                    text=joined_text,
                    token_count=count_tokens(joined_text),
                    metadata={
                        **base_meta,
                        "section_category": section_category,
                        "section_level": section_level,
                        "chunk_type": chunk_type,
                        "paragraph_ids": para_ids,
                        "inline_citations": citations,
                        "crossed_sections": [section_id],
                        "chunking_strategy": self.strategy_name,
                    },
                )
            )
            chunk_index += 1

        for seg_para_id, seg_text, seg_cits in segments:
            seg_tokens = count_tokens(seg_text)
            if buffer and (buffer_tokens + seg_tokens > self.target_tokens):
                flush_buffer()
                buffer = _carry_overlap(buffer, self.overlap_tokens)
                buffer_tokens = sum(count_tokens(s[1]) for s in buffer)
            buffer.append((seg_para_id, seg_text, seg_cits))
            buffer_tokens += seg_tokens

        flush_buffer()
        return chunks


@dataclass
class ParagraphChunker:
    """Baseline one-paragraph-per-chunk strategy (with abstract & tables)."""

    include_abstract: bool = True
    include_tables: bool = True
    strategy_name: str = "paragraph"

    def chunk_paper(self, paper: ParsedPaperDocument, job_id: str) -> list[ChunkRecord]:
        records: list[ChunkRecord] = []
        base_meta = _base_paper_metadata(paper)

        if self.include_abstract and paper.abstract.strip():
            text = paper.abstract.strip()
            records.append(
                ChunkRecord(
                    chunk_id=f"{paper.paper_id}:abstract:0",
                    paper_id=paper.paper_id,
                    job_id=job_id,
                    section_id="abstract",
                    section_heading="Abstract",
                    text=text,
                    token_count=count_tokens(text),
                    metadata={
                        **base_meta,
                        "section_category": "abstract",
                        "section_level": 1,
                        "chunk_type": "abstract",
                        "paragraph_ids": ["abstract-0"],
                        "inline_citations": [],
                        "crossed_sections": ["abstract"],
                        "chunking_strategy": self.strategy_name,
                    },
                )
            )

        for section in paper.sections:
            category = normalize_section_category(section.heading)
            for idx, para in enumerate(section.paragraphs):
                text = " ".join(para.text.split())
                if not text:
                    continue
                records.append(
                    ChunkRecord(
                        chunk_id=f"{paper.paper_id}:{section.section_id}:{idx}",
                        paper_id=paper.paper_id,
                        job_id=job_id,
                        section_id=section.section_id,
                        section_heading=section.heading,
                        text=text,
                        token_count=count_tokens(text),
                        metadata={
                            **base_meta,
                            "section_category": category,
                            "section_level": section.level,
                            "chunk_type": "prose",
                            "paragraph_ids": [para.paragraph_id],
                            "inline_citations": list(para.inline_citations),
                            "crossed_sections": [section.section_id],
                            "chunking_strategy": self.strategy_name,
                        },
                    )
                )

        if self.include_tables:
            for table in paper.tables:
                table_text = f"{table.caption}\n{table.markdown}".strip()
                if not table_text:
                    continue
                records.append(
                    ChunkRecord(
                        chunk_id=f"{paper.paper_id}:{table.table_id}:0",
                        paper_id=paper.paper_id,
                        job_id=job_id,
                        section_id=table.table_id,
                        section_heading=table.caption or f"Table {table.table_id}",
                        text=table_text,
                        token_count=count_tokens(table_text),
                        metadata={
                            **base_meta,
                            "section_category": "table",
                            "section_level": 2,
                            "chunk_type": "table",
                            "paragraph_ids": [],
                            "inline_citations": [],
                            "crossed_sections": [table.table_id],
                            "chunking_strategy": self.strategy_name,
                        },
                    )
                )
        return records


@dataclass
class FixedWindowChunker:
    """Naive fixed-token sliding window baseline across flattened document text."""

    window_tokens: int = 350
    overlap_tokens: int = 50
    strategy_name: str = "fixed_window"

    def chunk_paper(self, paper: ParsedPaperDocument, job_id: str) -> list[ChunkRecord]:
        if self.window_tokens <= 0 or self.overlap_tokens >= self.window_tokens:
            raise ValueError("Require 0 <= overlap_tokens < window_tokens")

        base_meta = _base_paper_metadata(paper)
        stream: list[tuple[str, str, str, str, list[str]]] = []

        if paper.abstract.strip():
            for word in paper.abstract.split():
                stream.append((word, "abstract", "Abstract", "abstract-0", []))

        for section in paper.sections:
            for para in section.paragraphs:
                for word in para.text.split():
                    stream.append(
                        (
                            word,
                            section.section_id,
                            section.heading,
                            para.paragraph_id,
                            list(para.inline_citations),
                        )
                    )

        for table in paper.tables:
            table_text = f"{table.caption} {table.markdown}".strip()
            for word in table_text.split():
                stream.append((word, table.table_id, table.caption or table.table_id, table.table_id, []))

        if not stream:
            return []

        # Map target token budget to approximate word window (~1.25 tokens/word on technical text).
        words_per_window = max(20, int(self.window_tokens / 1.25))
        word_overlap = max(0, int(self.overlap_tokens / 1.25))
        step = max(1, words_per_window - word_overlap)

        records: list[ChunkRecord] = []
        idx = 0
        for start in range(0, len(stream), step):
            end = start + words_per_window
            window = stream[start:end]
            if not window:
                break
            text = " ".join(item[0] for item in window)
            crossed_sections = _ordered_unique([item[1] for item in window])
            primary_sec_id = window[0][1]
            primary_heading = window[0][2]
            para_ids = _ordered_unique([item[3] for item in window])
            citations = _ordered_unique([cit for item in window for cit in item[4]])

            records.append(
                ChunkRecord(
                    chunk_id=f"{paper.paper_id}:flat:{idx}",
                    paper_id=paper.paper_id,
                    job_id=job_id,
                    section_id=primary_sec_id,
                    section_heading=primary_heading,
                    text=text,
                    token_count=count_tokens(text),
                    metadata={
                        **base_meta,
                        "section_category": normalize_section_category(primary_heading),
                        "section_level": 1,
                        "chunk_type": "fixed_window",
                        "paragraph_ids": para_ids,
                        "inline_citations": citations,
                        "crossed_sections": crossed_sections,
                        "chunking_strategy": self.strategy_name,
                    },
                )
            )
            idx += 1
            if start + words_per_window >= len(stream):
                break

        return records


def _base_paper_metadata(paper: ParsedPaperDocument) -> dict:
    meta = {
        "title": paper.title,
        "year": paper.metadata.get("year"),
        "doi": paper.metadata.get("doi"),
        "arxiv_id": paper.metadata.get("arxiv_id"),
    }
    return {k: v for k, v in meta.items() if v is not None}


def _ordered_unique(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        if item not in seen:
            seen.add(item)
            result.append(item)
    return result


def _carry_overlap(
    segments: list[tuple[str, str, list[str]]], overlap_tokens: int
) -> list[tuple[str, str, list[str]]]:
    if overlap_tokens <= 0 or not segments:
        return []
    carried: list[tuple[str, str, list[str]]] = []
    running = 0
    for seg in reversed(segments):
        seg_tokens = count_tokens(seg[1])
        if carried and running + seg_tokens > overlap_tokens:
            break
        carried.append(seg)
        running += seg_tokens
        if running >= overlap_tokens:
            break
    carried.reverse()
    return carried
