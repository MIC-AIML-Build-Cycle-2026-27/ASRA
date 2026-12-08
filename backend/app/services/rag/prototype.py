"""High-level RAG prototype wiring chunking, embedding, indexing, and retrieval."""

from __future__ import annotations

from dataclasses import dataclass, field

from app.services.rag.chunker import BaseChunker, SectionAwareChunker, format_embedding_text
from app.services.rag.embedder import Embedder, HashingTFEmbedder
from app.services.rag.models import ChunkRecord, ParsedPaperDocument, RetrievalHit, RetrievalRequest
from app.services.rag.retriever import BM25Retriever, DenseVectorRetriever, HybridRRFRetriever, InMemoryChunkStore


@dataclass
class RAGPrototype:
    """End-to-end Week 1 RAG ingestion and retrieval prototype."""

    chunker: BaseChunker = field(default_factory=SectionAwareChunker)
    embedder: Embedder = field(default_factory=HashingTFEmbedder)
    retrieval_mode: str = "hybrid_rrf"
    include_context_header: bool = True
    store: InMemoryChunkStore = field(default_factory=InMemoryChunkStore)

    def __post_init__(self) -> None:
        self._retriever = self._build_retriever()

    def _build_retriever(self) -> BM25Retriever | DenseVectorRetriever | HybridRRFRetriever:
        if self.retrieval_mode == "bm25":
            return BM25Retriever(store=self.store)
        if self.retrieval_mode == "dense":
            return DenseVectorRetriever(store=self.store, embedder=self.embedder)
        if self.retrieval_mode == "hybrid_rrf":
            return HybridRRFRetriever(store=self.store, embedder=self.embedder)
        raise ValueError(f"Unsupported retrieval_mode: {self.retrieval_mode}")

    def ingest_paper(self, paper: ParsedPaperDocument, job_id: str) -> list[ChunkRecord]:
        """Chunk a ParsedPaperDocument, generate embeddings, and store ChunkRecords."""
        chunks = self.chunker.chunk_paper(paper, job_id=job_id)
        if not chunks:
            return []

        texts_to_embed = [
            format_embedding_text(chunk, paper.title) if self.include_context_header else chunk.text
            for chunk in chunks
        ]
        vectors = self.embedder.embed_documents(texts_to_embed)
        for chunk, vector in zip(chunks, vectors):
            chunk.embedding = vector
            chunk.metadata["embedding_model"] = self.embedder.model_name
            chunk.metadata["embedding_dim"] = len(vector)
            chunk.metadata["embedding_context_header"] = self.include_context_header

        self.store.add_chunks(chunks)
        return chunks

    def ingest_papers(self, papers: list[ParsedPaperDocument], job_id: str) -> list[ChunkRecord]:
        """Ingest multiple papers under the same research job_id."""
        all_chunks: list[ChunkRecord] = []
        for paper in papers:
            all_chunks.extend(self.ingest_paper(paper, job_id=job_id))
        return all_chunks

    def retrieve(self, request: RetrievalRequest) -> list[RetrievalHit]:
        """Execute a RetrievalRequest against the indexed chunks."""
        return self._retriever.retrieve(request)
