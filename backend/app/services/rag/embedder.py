"""Embedding adapters for ASRA RAG Week 1 evaluation and Week 2+ pipeline.

Supports:
- SentenceTransformerEmbedder: local or HuggingFace dense encoders
  (e.g., all-MiniLM-L6-v2 [384d], bge-small-en-v1.5 [384d], bge-m3 [1024d]).
- HashingTFEmbedder: deterministic zero-dependency n-gram hashing embedder
  for fast offline unit tests and CI checks without model downloads.
"""

from __future__ import annotations

import hashlib
import math
import re
from dataclasses import dataclass, field
from typing import Any, Protocol

_WORD_RE = re.compile(r"[a-z0-9]+")


def l2_normalize(vector: list[float]) -> list[float]:
    """Return unit-length L2-normalized vector (or zero vector if norm is 0)."""
    norm = math.sqrt(sum(v * v for v in vector))
    if norm == 0.0:
        return vector
    return [v / norm for v in vector]


class Embedder(Protocol):
    """Unified embedding provider contract."""

    model_name: str
    dimension: int

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        """Encode passage/chunk texts into L2-normalized float vectors."""

    def embed_query(self, text: str) -> list[float]:
        """Encode a search query into an L2-normalized float vector."""


@dataclass
class HashingTFEmbedder:
    """Deterministic n-gram feature-hashing embedder (zero external ML deps)."""

    dimension: int = 384
    model_name: str = "hashing-ngram-384"

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._encode_single(text) for text in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._encode_single(text)

    def _encode_single(self, text: str) -> list[float]:
        vec = [0.0] * self.dimension
        tokens = _WORD_RE.findall(text.lower())
        if not tokens:
            return vec

        # Word unigrams (weight 1.0) + word bigrams (weight 0.7) + char 4-grams (weight 0.35)
        features: list[tuple[str, float]] = [(f"w1:{tok}", 1.0) for tok in tokens]
        for i in range(len(tokens) - 1):
            features.append((f"w2:{tokens[i]}_{tokens[i + 1]}", 0.7))
        for tok in tokens:
            if len(tok) >= 4:
                for j in range(len(tok) - 3):
                    features.append((f"c4:{tok[j:j+4]}", 0.35))

        for feat, weight in features:
            digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
            raw_int = int.from_bytes(digest, "little")
            idx = raw_int % self.dimension
            sign = 1.0 if ((raw_int >> 63) & 1) == 0 else -1.0
            vec[idx] += sign * weight

        return l2_normalize(vec)


@dataclass
class SentenceTransformerEmbedder:
    """Dense embedding wrapper around sentence-transformers."""

    model_name: str = "sentence-transformers/all-MiniLM-L6-v2"
    local_files_only: bool = True
    batch_size: int = 32
    query_prefix: str = ""
    _model: Any = field(default=None, init=False, repr=False)
    _dimension: int = field(default=0, init=False, repr=False)

    def _load(self) -> Any:
        if self._model is None:
            from sentence_transformers import SentenceTransformer

            model_path = self.model_name
            if self.local_files_only:
                try:
                    from huggingface_hub import snapshot_download

                    model_path = snapshot_download(self.model_name, local_files_only=True)
                except Exception:
                    model_path = self.model_name

            self._model = SentenceTransformer(
                model_path,
                local_files_only=self.local_files_only,
            )
            dim = self._model.get_sentence_embedding_dimension()
            self._dimension = int(dim) if dim is not None else 0
        return self._model

    @property
    def dimension(self) -> int:
        if self._dimension == 0:
            self._load()
        return self._dimension

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        model = self._load()
        vectors = model.encode(
            texts,
            batch_size=self.batch_size,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return [list(map(float, row)) for row in vectors]

    def embed_query(self, text: str) -> list[float]:
        model = self._load()
        prompt_text = f"{self.query_prefix}{text}" if self.query_prefix else text
        vectors = model.encode(
            [prompt_text],
            batch_size=1,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return list(map(float, vectors[0]))
