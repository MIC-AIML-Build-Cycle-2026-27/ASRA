import json
from typing import Any, Callable

from langchain_core.tools import tool

from app.services.rag.models import RetrievalRequest
from app.services.rag.prototype import RAGPrototype


def build_agent_tools(
    rag: RAGPrototype,
    discovery_fn: Callable[[str, int], Any] | None = None,
):
    """Build the paper discovery and paper reading tools."""

    @tool
    def discover_papers(query: str, max_papers: int = 5) -> str:
        """Find research papers relevant to a research query."""

        if discovery_fn is None:
            return json.dumps({
                "error": "Discovery service is not connected yet."
            })

        results = discovery_fn(query, max_papers)

        return json.dumps(results, default=str, ensure_ascii=False)

    @tool
    def read_papers(
        job_id: str,
        query: str,
        paper_ids: list[str] | None = None,
        top_k: int = 8,
    ) -> str:
        """Retrieve relevant passages from previously indexed research papers."""

        request = RetrievalRequest(
            job_id=job_id,
            query_text=query,
            top_k=top_k,
            paper_ids=paper_ids,
        )

        results = rag.retrieve(request)

        return json.dumps(
            [result.to_dict() for result in results],
            default=str,
            ensure_ascii=False,
        )

    return [discover_papers, read_papers]
