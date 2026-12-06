# ASRA Backend

Python FastAPI gateway and modular research services for the Autonomous Scientific Research Agent (ASRA).

## Planned Module Layout

```text
backend/
├── app/
│   ├── api/                  # FastAPI gateway, routers, auth middleware, OpenAPI schemas (Udarsh, Anas)
│   ├── services/
│   │   ├── discovery/        # Academic API connectors: Semantic Scholar, arXiv, Crossref, OpenAlex (Sanjay)
│   │   ├── analysis/         # PDF/text extraction (PyMuPDF, Docling/GROBID) and structured JSON (Lakshnaa)
│   │   ├── rag/              # Chunking, embeddings, retrieval, citation-aware re-ranking (Alok)
│   │   ├── agents/           # LLM + agent orchestration, claim verification, Critic stages (Amrit)
│   │   ├── experiment/       # Experiment planning and code reproduction loop (Pranav, Amrit)
│   │   └── sandbox/          # Isolated Docker sandbox runner and execution API (Pranav)
│   └── memory/               # Research Memory: PostgreSQL, pgvector, Supabase Storage, Knowledge Graph (Harmeet, Pranav, Anas)
└── tests/                    # Automated backend unit and integration tests
```

## Notes

- **Gateway scaffolding** (`pyproject.toml`, FastAPI entrypoint, async job model) is owned by **Udarsh** (`@udarshcodes`) in Week 1.
- **Cross-module API contracts** and shared JSON schemas live in [`docs/contracts/api-contract.md`](../docs/contracts/api-contract.md).
- Keep service boundaries clean: the **Critic** stage acts as an independent validation component rather than writing directly to Research Memory without orchestration.
