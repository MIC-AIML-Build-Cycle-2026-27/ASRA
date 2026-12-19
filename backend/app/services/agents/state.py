from typing import Any, TypedDict


class AgentState(TypedDict):
    job_id: str
    query: str
    paper_ids: list[str]
    messages: list[Any]
    retrieved_chunks: list[dict[str, Any]]
    final_answer: str
    error: str | None