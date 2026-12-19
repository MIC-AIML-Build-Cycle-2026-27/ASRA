
import json

from app.services.agents.tools import build_agent_tools
from app.services.rag.models import (
    ParsedPaperDocument,
    PaperSection,
    PaperParagraph,
)
from app.services.rag.prototype import RAGPrototype


def test_read_papers():
    rag = RAGPrototype()

    paper = ParsedPaperDocument(
        paper_id="paper-001",
        title="Deep Learning for Image Classification",
        abstract="A study of convolutional neural networks.",
        sections=[
            PaperSection(
                section_id="section-001",
                heading="Introduction",
                level=1,
                paragraphs=[
                    PaperParagraph(
                        paragraph_id="paragraph-001",
                        text=(
                            "Convolutional neural networks are widely "
                            "used for image classification tasks."
                        ),
                    )
                ],
            )
        ],
    )

    rag.ingest_paper(paper, job_id="job-001")

    discover_papers, read_papers = build_agent_tools(rag=rag)

    result = read_papers.invoke({
        "job_id": "job-001",
        "query": "convolutional neural networks for image classification",
        "paper_ids": ["paper-001"],
        "top_k": 5,
    })

    results = json.loads(result)

    assert len(results) > 0
    assert results[0]["paper_id"] == "paper-001"
    assert "convolutional neural networks" in results[0]["text"].lower()


def test_discover_papers_without_integration():
    rag = RAGPrototype()

    discover_papers, read_papers = build_agent_tools(rag=rag)

    result = discover_papers.invoke({
        "query": "machine learning research",
        "max_papers": 5,
    })

    data = json.loads(result)

    assert "error" in data
    assert "not connected" in data["error"].lower()


def test_discover_papers_with_adapter():
    rag = RAGPrototype()

    def fake_discovery(query, max_papers):
        return [
            {
                "paper_id": "paper-001",
                "title": "Sample Research Paper",
            }
        ]

    discover_papers, read_papers = build_agent_tools(
        rag=rag,
        discovery_fn=fake_discovery,
    )

    result = discover_papers.invoke({
        "query": "machine learning",
        "max_papers": 5,
    })

    data = json.loads(result)

    assert data[0]["paper_id"] == "paper-001"
