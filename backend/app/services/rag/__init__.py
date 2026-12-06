"""ASRA RAG pipeline package (chunking, embeddings, retrieval)."""

from app.services.rag.chunker import (
    FixedWindowChunker,
    ParagraphChunker,
    SectionAwareChunker,
    count_tokens,
    format_embedding_text,
    normalize_section_category,
)
from app.services.rag.embedder import Embedder, HashingTFEmbedder, SentenceTransformerEmbedder
from app.services.rag.models import (
    ChunkRecord,
    CodeSnippet,
    PaperParagraph,
    PaperReference,
    PaperSection,
    PaperTable,
    ParsedPaperDocument,
    RetrievalHit,
    RetrievalRequest,
)
from app.services.rag.prototype import RAGPrototype
from app.services.rag.retriever import (
    BM25Retriever,
    DenseVectorRetriever,
    HybridRRFRetriever,
    InMemoryChunkStore,
)

__all__ = [
    "BM25Retriever",
    "ChunkRecord",
    "CodeSnippet",
    "DenseVectorRetriever",
    "Embedder",
    "FixedWindowChunker",
    "HashingTFEmbedder",
    "HybridRRFRetriever",
    "InMemoryChunkStore",
    "PaperParagraph",
    "PaperReference",
    "PaperSection",
    "PaperTable",
    "ParagraphChunker",
    "ParsedPaperDocument",
    "RAGPrototype",
    "RetrievalHit",
    "RetrievalRequest",
    "SectionAwareChunker",
    "SentenceTransformerEmbedder",
    "count_tokens",
    "format_embedding_text",
    "normalize_section_category",
]
