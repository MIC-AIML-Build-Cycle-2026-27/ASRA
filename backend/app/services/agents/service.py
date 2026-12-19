from typing import Any, Callable

from app.services.agents.graph import build_agent
from app.services.rag.prototype import RAGPrototype

from typing import Any, Callable

from app.services.agents.graph import build_agent
from app.services.rag.prototype import RAGPrototype


class AgentService:
    """Callable service interface for the ASRA research agent."""

    def __init__(
        self,
        rag: RAGPrototype | None = None,
        discovery_fn: Callable | None = None,
        model: str = "qwen3.5:9b",
    ):
        self.rag = rag or RAGPrototype()

        self.agent = build_agent(
            rag=self.rag,
            discovery_fn=discovery_fn,
            model=model,
        )

    def run(
        self,
        query: str,
        job_id: str,
        paper_ids: list[str] | None = None,
    ) -> dict[str, Any]:
        """Run the research agent and return its final response."""

        result = self.agent.invoke({
            "messages": [
                {
                    "role": "user",
                    "content": (
                        f"Research job ID: {job_id}\n"
                        f"Paper IDs already available: {paper_ids or []}\n"
                        f"Research question: {query}"
                    ),
                }
            ]
        })

        messages = result.get("messages", [])
        final_answer = messages[-1].content if messages else ""

        return {
            "job_id": job_id,
            "query": query,
            "paper_ids": paper_ids or [],
            "final_answer": final_answer,
            "messages": messages,
        }
