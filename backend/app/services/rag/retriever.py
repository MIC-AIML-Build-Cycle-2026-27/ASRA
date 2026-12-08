"""Retrieval patterns for ASRA Week 1 prototype and benchmarking.

Implements the frozen Query Contract from docs/contracts/api-contract.md (Section 4.3):
  retrieve(RetrievalRequest) -> list[RetrievalHit]

Strategies implemented:
- BM25Retriever: lexical Okapi BM25 baseline
- DenseVectorRetriever: dense cosine similarity over ChunkRecord.embedding
- HybridRRFRetriever: Reciprocal Rank Fusion (Dense + BM25), recommended ASRA default
"""

from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass, field

from app.services.rag.embedder import Embedder
from app.services.rag.models import ChunkRecord, RetrievalHit, RetrievalRequest

_WORD_RE = re.compile(r"[a-z0-9]+")


def _tokenize_lexical(text: str) -> list[str]:
    return _WORD_RE.findall(text.lower())


def cosine_similarity(a: list[float], b: list[float]) -> float:
    """Dot product for L2-normalized vectors, with safe norm fallback."""
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def _matches_section_filter(chunk: ChunkRecord, section_filter: str | list[str] | None) -> bool:
    if section_filter is None:
        return True
    filters = [section_filter] if isinstance(section_filter, str) else list(section_filter)
    normalized = [f.strip().lower() for f in filters if f and f.strip()]
    if not normalized:
        return True

    sec_id = chunk.section_id.lower()
    sec_cat = str(chunk.metadata.get("section_category", "")).lower()
    sec_heading = chunk.section_heading.lower()
    crossed = [str(s).lower() for s in chunk.metadata.get("crossed_sections", [])]

    for target in normalized:
        if target == sec_id or target == sec_cat or target in crossed:
            return True
        if target in sec_heading:
            return True
    return False


@dataclass
class InMemoryChunkStore:
    """In-memory vector & metadata store mirroring Week 2 pgvector filtering."""

    chunks: list[ChunkRecord] = field(default_factory=list)

    def add_chunks(self, records: list[ChunkRecord]) -> None:
        self.chunks.extend(records)

    def clear(self) -> None:
        self.chunks.clear()

    def filter_chunks(self, request: RetrievalRequest) -> list[ChunkRecord]:
        paper_set = set(request.paper_ids) if request.paper_ids else None
        filtered: list[ChunkRecord] = []
        for chunk in self.chunks:
            if chunk.job_id != request.job_id:
                continue
            if paper_set is not None and chunk.paper_id not in paper_set:
                continue
            if not _matches_section_filter(chunk, request.section_filter):
                continue
            filtered.append(chunk)
        return filtered


def _chunk_to_hit(chunk: ChunkRecord, score: float, retrieval_mode: str) -> RetrievalHit:
    meta = {
        **chunk.metadata,
        "section_heading": chunk.section_heading,
        "token_count": chunk.token_count,
        "retrieval_mode": retrieval_mode,
    }
    return RetrievalHit(
        chunk_id=chunk.chunk_id,
        paper_id=chunk.paper_id,
        section_id=chunk.section_id,
        text=chunk.text,
        score=round(float(score), 6),
        metadata=meta,
    )


@dataclass
class BM25Retriever:
    """Okapi BM25 lexical retriever over ChunkRecord text + section heading."""

    store: InMemoryChunkStore
    k1: float = 1.5
    b: float = 0.75
    mode_name: str = "bm25"

    def retrieve(self, request: RetrievalRequest) -> list[RetrievalHit]:
        if request.top_k <= 0:
            return []
        candidates = self.store.filter_chunks(request)
        if not candidates:
            return []

        query_terms = _tokenize_lexical(request.query_text)
        if not query_terms:
            return []

        scored = self._score_candidates(candidates, query_terms)
        scored.sort(key=lambda item: item[1], reverse=True)
        return [_chunk_to_hit(chunk, score, self.mode_name) for chunk, score in scored[: request.top_k]]

    def rank_all(self, candidates: list[ChunkRecord], query_text: str) -> list[tuple[ChunkRecord, float]]:
        query_terms = _tokenize_lexical(query_text)
        if not candidates or not query_terms:
            return [(c, 0.0) for c in candidates]
        scored = self._score_candidates(candidates, query_terms)
        scored.sort(key=lambda item: item[1], reverse=True)
        return scored

    def _score_candidates(
        self, candidates: list[ChunkRecord], query_terms: list[str]
    ) -> list[tuple[ChunkRecord, float]]:
        doc_tokens = [_tokenize_lexical(f"{c.section_heading} {c.text}") for c in candidates]
        n_docs = len(candidates)
        avg_dl = sum(len(toks) for toks in doc_tokens) / max(1, n_docs)

        df: Counter[str] = Counter()
        term_freqs: list[Counter[str]] = []
        for toks in doc_tokens:
            tf = Counter(toks)
            term_freqs.append(tf)
            for term in tf:
                df[term] += 1

        results: list[tuple[ChunkRecord, float]] = []
        for chunk, toks, tf in zip(candidates, doc_tokens, term_freqs):
            dl = len(toks)
            score = 0.0
            for q in query_terms:
                if q not in tf:
                    continue
                n_q = df[q]
                idf = math.log(1.0 + (n_docs - n_q + 0.5) / (n_q + 0.5))
                freq = tf[q]
                denom = freq + self.k1 * (1.0 - self.b + self.b * (dl / max(1.0, avg_dl)))
                score += idf * ((freq * (self.k1 + 1.0)) / denom)
            results.append((chunk, score))
        return results


@dataclass
class DenseVectorRetriever:
    """Dense cosine similarity retriever using the configured Embedder."""

    store: InMemoryChunkStore
    embedder: Embedder
    mode_name: str = "dense"

    def retrieve(self, request: RetrievalRequest) -> list[RetrievalHit]:
        if request.top_k <= 0:
            return []
        candidates = self.store.filter_chunks(request)
        if not candidates:
            return []
        scored = self.rank_all(candidates, request.query_text)
        return [_chunk_to_hit(chunk, score, self.mode_name) for chunk, score in scored[: request.top_k]]

    def rank_all(self, candidates: list[ChunkRecord], query_text: str) -> list[tuple[ChunkRecord, float]]:
        if not candidates:
            return []
        query_vec = self.embedder.embed_query(query_text)
        scored = [(chunk, cosine_similarity(query_vec, chunk.embedding)) for chunk in candidates]
        scored.sort(key=lambda item: item[1], reverse=True)
        return scored


@dataclass
class HybridRRFRetriever:
    """Hybrid Dense + BM25 retriever fused with Reciprocal Rank Fusion (RRF)."""

    store: InMemoryChunkStore
    embedder: Embedder
    rrf_k: int = 60
    dense_weight: float = 0.65
    bm25_weight: float = 0.35
    mode_name: str = "hybrid_rrf"

    def __post_init__(self) -> None:
        self._dense = DenseVectorRetriever(store=self.store, embedder=self.embedder)
        self._bm25 = BM25Retriever(store=self.store)

    def retrieve(self, request: RetrievalRequest) -> list[RetrievalHit]:
        if request.top_k <= 0:
            return []
        candidates = self.store.filter_chunks(request)
        if not candidates:
            return []

        dense_ranked = self._dense.rank_all(candidates, request.query_text)
        bm25_ranked = self._bm25.rank_all(candidates, request.query_text)

        rrf_scores: dict[str, float] = {c.chunk_id: 0.0 for c in candidates}
        chunk_by_id: dict[str, ChunkRecord] = {c.chunk_id: c for c in candidates}
        dense_raw: dict[str, float] = {}
        bm25_raw: dict[str, float] = {}

        for rank, (chunk, score) in enumerate(dense_ranked, start=1):
            rrf_scores[chunk.chunk_id] += self.dense_weight / (self.rrf_k + rank)
            dense_raw[chunk.chunk_id] = round(score, 6)

        for rank, (chunk, score) in enumerate(bm25_ranked, start=1):
            # Only reward BM25 when there is at least one lexical term match.
            if score > 0.0:
                rrf_scores[chunk.chunk_id] += self.bm25_weight / (self.rrf_k + rank)
            bm25_raw[chunk.chunk_id] = round(score, 6)

        sorted_ids = sorted(rrf_scores, key=lambda cid: rrf_scores[cid], reverse=True)
        hits: list[RetrievalHit] = []
        for cid in sorted_ids[: request.top_k]:
            chunk = chunk_by_id[cid]
            hit = _chunk_to_hit(chunk, rrf_scores[cid], self.mode_name)
            hit.metadata["dense_score"] = dense_raw.get(cid, 0.0)
            hit.metadata["bm25_score"] = bm25_raw.get(cid, 0.0)
            hits.append(hit)
        return hits
