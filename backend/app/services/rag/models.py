"""Data contracts for Document Parsing, Chunk Ingestion, and RAG Retrieval.

Aligned with docs/contracts/api-contract.md (Sections 4.2 and 4.3).
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass(frozen=True)
class PaperParagraph:
    """Single paragraph within a parsed paper section."""

    paragraph_id: str
    text: str
    inline_citations: list[str] = field(default_factory=list)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> PaperParagraph:
        return cls(
            paragraph_id=str(data["paragraph_id"]),
            text=str(data["text"]),
            inline_citations=list(data.get("inline_citations", [])),
        )


@dataclass(frozen=True)
class PaperSection:
    """Hierarchical section inside a ParsedPaperDocument."""

    section_id: str
    heading: str
    level: int
    paragraphs: list[PaperParagraph] = field(default_factory=list)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> PaperSection:
        return cls(
            section_id=str(data["section_id"]),
            heading=str(data["heading"]),
            level=int(data.get("level", 1)),
            paragraphs=[PaperParagraph.from_dict(p) for p in data.get("paragraphs", [])],
        )


@dataclass(frozen=True)
class PaperTable:
    """Extracted table represented in Markdown."""

    table_id: str
    caption: str
    markdown: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> PaperTable:
        return cls(
            table_id=str(data["table_id"]),
            caption=str(data.get("caption", "")),
            markdown=str(data.get("markdown", "")),
        )


@dataclass(frozen=True)
class CodeSnippet:
    """Extracted code or pseudocode block from a paper."""

    snippet_id: str
    language: str
    content: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> CodeSnippet:
        return cls(
            snippet_id=str(data["snippet_id"]),
            language=str(data.get("language", "text")),
            content=str(data.get("content", "")),
        )


@dataclass(frozen=True)
class PaperReference:
    """Bibliography entry referenced by inline_citations."""

    ref_id: str
    raw: str
    doi: str | None = None
    title: str | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> PaperReference:
        return cls(
            ref_id=str(data["ref_id"]),
            raw=str(data.get("raw", "")),
            doi=data.get("doi"),
            title=data.get("title"),
        )


@dataclass(frozen=True)
class ParsedPaperDocument:
    """Frozen ParsedPaperDocument contract from Section 4.2 of api-contract.md."""

    paper_id: str
    title: str
    abstract: str
    sections: list[PaperSection] = field(default_factory=list)
    tables: list[PaperTable] = field(default_factory=list)
    code_snippets: list[CodeSnippet] = field(default_factory=list)
    references: list[PaperReference] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> ParsedPaperDocument:
        return cls(
            paper_id=str(data["paper_id"]),
            title=str(data["title"]),
            abstract=str(data.get("abstract", "")),
            sections=[PaperSection.from_dict(s) for s in data.get("sections", [])],
            tables=[PaperTable.from_dict(t) for t in data.get("tables", [])],
            code_snippets=[CodeSnippet.from_dict(c) for c in data.get("code_snippets", [])],
            references=[PaperReference.from_dict(r) for r in data.get("references", [])],
            metadata=dict(data.get("metadata", {})),
        )


@dataclass
class ChunkRecord:
    """Frozen Chunk Ingestion Contract (Section 4.3 of api-contract.md)."""

    chunk_id: str
    paper_id: str
    job_id: str
    section_id: str
    section_heading: str
    text: str
    token_count: int
    metadata: dict[str, Any] = field(default_factory=dict)
    embedding: list[float] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> ChunkRecord:
        return cls(
            chunk_id=str(data["chunk_id"]),
            paper_id=str(data["paper_id"]),
            job_id=str(data["job_id"]),
            section_id=str(data["section_id"]),
            section_heading=str(data["section_heading"]),
            text=str(data["text"]),
            token_count=int(data["token_count"]),
            metadata=dict(data.get("metadata", {})),
            embedding=[float(x) for x in data.get("embedding", [])],
        )


@dataclass(frozen=True)
class RetrievalRequest:
    """Frozen Query Contract input (Section 4.3 of api-contract.md)."""

    job_id: str
    query_text: str
    top_k: int = 8
    paper_ids: list[str] | None = None
    section_filter: str | list[str] | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class RetrievalHit:
    """Frozen Query Contract output item (Section 4.3 of api-contract.md)."""

    chunk_id: str
    paper_id: str
    section_id: str
    text: str
    score: float
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
