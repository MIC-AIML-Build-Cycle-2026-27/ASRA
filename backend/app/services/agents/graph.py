from langchain_ollama import ChatOllama
from langgraph.prebuilt import create_react_agent

from app.services.agents.prompts import SYSTEM_PROMPT
from app.services.agents.tools import build_agent_tools
from app.services.rag.prototype import RAGPrototype


def build_agent(
    rag: RAGPrototype,
    discovery_fn=None,
    model: str = "qwen3.5:9b",
):
    """Build the ASRA research agent."""

    llm = ChatOllama(
        model=model,
        temperature=0,
    )

    tools = build_agent_tools(
        rag=rag,
        discovery_fn=discovery_fn,
    )

    agent = create_react_agent(
        model=llm,
        tools=tools,
        prompt=SYSTEM_PROMPT,
    )

    return agent
