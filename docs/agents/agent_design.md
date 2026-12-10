# ASRA Agent Design

**Project:** Autonomous Scientific Research Agent (ASRA)  
**Document:** LLM Comparison, Agent Framework, State Graph, Tool Definitions and Prompt Templates  
**Status:** Week 1 Design Proposal  
**Date:** 9 December 2026

---

## 1. Purpose

This document defines the proposed agent architecture for the Autonomous Scientific Research Agent (ASRA). It establishes the initial design for the LLM runtime, candidate model comparison, agent orchestration framework, state graph, tool interfaces and prompt templates.

The document covers:

- Comparison of the candidate Large Language Models.
- Selection of the LLM runtime and agent framework.
- LangGraph state graph and workflow.
- Agent state structure.
- Tool definitions and integration boundaries.
- Research analysis and hypothesis generation.
- Two-stage Critic validation.
- Claim and citation traceability.
- Prompt templates.
- Structured-output validation, error handling and testing considerations.

The objective is to establish a consistent design for the Agents & Critic subsystem while maintaining compatibility with the existing ASRA architecture and cross-module API contracts.

## 2. LLM Runtime and Model Comparison

### 2.1 LLM Runtime: Ollama

**Ollama is selected as the LLM runtime for the initial ASRA implementation.**

Ollama provides a local interface for running and interacting with supported language models. It allows the agent application to communicate with different models through an API without tightly coupling the application logic to a particular model.

The integration should be configurable so that different candidate models can be evaluated without modifying the agent workflow.

### 2.2 Candidate Models

The following models will be evaluated:

1. Qwen 3.5 9B
2. Qwen 3 8B
3. Llama 3 8B

The objective is to identify the model most suitable for ASRA's research-oriented tasks.

| Evaluation factor | Qwen 3.5 9B | Qwen 3 8B | Llama 3 8B |
|---|---|---|---|
| Model size | 9 billion parameters | 8 billion parameters | 8 billion parameters |
| Model capacity | Slightly higher parameter capacity among these candidates | Comparable 8B-class capacity | Comparable 8B-class capacity |
| Research analysis | Candidate for complex paper analysis and multi-step reasoning | Candidate for structured research analysis and multi-step reasoning | Candidate for general research analysis |
| Structured output | Requires schema-compliance testing | Requires schema-compliance testing | Requires schema-compliance testing |
| Citation handling | Requires evidence-grounding and citation testing | Requires evidence-grounding and citation testing | Requires evidence-grounding and citation testing |
| Execution efficiency | Expected to require slightly more resources than the 8B models under comparable configurations | Comparable resource profile to other 8B-class models; must be measured | Must be measured against both Qwen candidates |
| Context handling | Verify supported context configuration for the exact Ollama tag | Verify supported context configuration for the exact Ollama tag | Verify supported context configuration for the exact Ollama tag |
| Main evaluation focus | Research reasoning, analysis quality and reliability | Reasoning capability, structured output and efficiency | General reasoning, consistency and reliability |

*Note: Model capabilities, context limits, quantization, memory requirements and performance depend on the exact model tag and runtime configuration. Parameter count alone does not establish task quality. The comparison describes evaluation expectations, not measured benchmark results.*

### 2.3 Evaluation Criteria

All three models will be evaluated using the same ASRA task set and comparable runtime configurations.

The evaluation should cover:

- **Research reasoning:** Ability to understand research questions and produce logically supported analysis.
- **Evidence grounding:** Whether generated claims are supported by retrieved academic material.
- **Citation accuracy:** Whether citations correctly identify the sources supporting a claim.
- **Structured-output reliability:** Ability to generate valid JSON matching the required schemas.
- **Critic performance:** Ability to identify unsupported claims, missing evidence, contradictions and methodological weaknesses.
- **Revision quality:** Ability to address Critic feedback without introducing new unsupported claims.
- **Consistency:** Stability of outputs across repeated runs.
- **Latency:** Time required to complete the same task.
- **Resource usage:** Runtime requirements under the intended deployment configuration.

The common evaluation set should include:

1. Research paper summarisation.
2. Evidence extraction.
3. Research gap identification.
4. Hypothesis generation.
5. Citation verification.
6. Critic evaluation.
7. Structured JSON generation.
8. Revision after Critic feedback.
9. Experiment result interpretation.

Where possible, all models should receive the same prompts, retrieved evidence, output schemas and evaluation criteria.

### 2.4 Model Comparison Verdict

All three models are viable candidates for evaluation, but their suitability cannot be established reliably from parameter count or general model descriptions alone.

- **Qwen 3.5 9B:** Higher-capacity candidate for research analysis and multi-step reasoning.
- **Qwen 3 8B:** Alternative 8B-class candidate from the Qwen family whose reasoning quality and efficiency should be evaluated against ASRA's requirements.
- **Llama 3 8B:** Alternative general-purpose 8B candidate for comparison.

**Final model selection is deferred until project-specific testing is completed.**

The model demonstrating the best overall balance of research reasoning, evidence grounding, citation accuracy, structured-output reliability, consistency and execution efficiency will be selected.

The application should therefore keep the model configurable through the Ollama integration.

## 3. Agent Framework Selection

### 3.1 Selected Framework: LangGraph

**LangGraph is selected as the agent orchestration framework for ASRA.**

LangGraph supports stateful, graph-based workflows in which an agent progresses through defined nodes and transitions. It supports conditional routing, shared state and iterative execution.

These capabilities are relevant to ASRA because its research process consists of multiple dependent stages, including evidence analysis, hypothesis generation, Critic validation, experiment execution and result validation.

### 3.2 Why LangGraph?

The main reasons for selecting LangGraph are:

- **Explicit workflow control:** Each research stage can be represented as a separate node.
- **State management:** Information can be carried between stages through a shared state.
- **Conditional routing:** The workflow can proceed, revise or terminate based on validation results.
- **Revision loops:** Critic feedback can return the workflow to an earlier stage.
- **Tool integration:** Retrieval, citation and experiment services can be accessed through defined tools.
- **Modularity:** Individual nodes can be developed and tested independently.
- **Execution visibility:** Workflow transitions and state updates can be inspected.

### 3.3 Framework Comparison

| Framework | Approach | Strengths | Limitations for ASRA |
|---|---|---|---|
| LangGraph | Stateful graph-based orchestration | Explicit state, conditional routing, controlled loops and modular workflows | Requires workflow and state design |
| CrewAI | Role-oriented multi-agent orchestration | Convenient abstractions for role-based agent collaboration | Less direct control over a custom state graph and complex workflow transitions |
| Custom Python orchestration | Manually implemented workflow logic | Maximum implementation flexibility | Requires manual handling of state, retries, routing and workflow control |

**Verdict:** LangGraph is selected because ASRA requires an explicit, stateful research pipeline with conditional Critic decisions and controlled revision loops. It provides a suitable structure for implementing these requirements while keeping individual workflow stages modular.

## 4. Agent Architecture and Integration Boundaries

The Agents & Critic subsystem is part of the existing ASRA backend architecture.

It is responsible for coordinating research analysis, hypothesis generation, validation and experiment-related workflow execution.

It must integrate with the existing services rather than duplicate their responsibilities.

### 4.1 Architecture Responsibilities

| Component | Responsibility | Agent integration |
|---|---|---|
| Discovery Service | Academic API connectors and paper collection | Receives relevant paper information through the existing workflow |
| Document Intelligence | Academic PDF parsing into structured JSON and citation mapping | Consumes structured paper representations |
| RAG Pipeline | Chunking, embeddings, vector retrieval and re-ranking | Provides relevant evidence to the agent |
| Agents & Critic | LLM orchestration, claim extraction and two-stage validation | Coordinates research reasoning and validation |
| Experiment Service | Experiment planning, requests and execution coordination | Receives approved experiment requests |
| Docker Sandbox | Isolated execution of experiment code | Executes experiments through the Experiment Service |
| Research Memory | Persistent research data, vector storage and knowledge graph | Stores and retrieves research information through agreed interfaces |
| API Gateway | API endpoints, authentication and asynchronous job orchestration | Coordinates the overall workflow |

### 4.2 Critic Service Boundary

The Critic remains an independent validation component within the Agents & Critic subsystem.

LangGraph orchestrates the two Critic validation stages by invoking the Critic component through its agreed interface.

The Critic's validation responsibilities must not be duplicated inside the orchestration layer.

LangGraph is responsible for:

- Passing the research analysis and evidence to the Critic.
- Receiving the structured Critic report.
- Evaluating the returned verdict for workflow routing.
- Sending revision instructions to the appropriate stage.
- Controlling the revision loop and its maximum attempts.

The Critic is responsible for evaluating the quality, consistency and evidence support of the research outputs.

### 4.3 Experiment Service and Docker Sandbox Boundary

The Experiment Service and Docker Sandbox have separate responsibilities.

- The **Experiment Service** manages experiment requests, execution coordination, experiment status and result retrieval.
- The **Docker Sandbox** provides isolated execution of submitted experiment code and returns execution outputs, metrics and artifacts.

LangGraph should communicate with the Experiment Service through the agreed API interface. It should not directly bypass the Experiment Service to execute code inside the sandbox.

## 5. LangGraph State Graph

### 5.1 Proposed Research Workflow

The graph represents the orchestration workflow across the existing ASRA services.

```mermaid
flowchart TD
    A([Start]) --> B[Initialize Research State]
    B --> C[Retrieve Relevant Papers and Evidence]
    C --> D[Analyze Research Evidence]
    D --> E[Identify Research Gaps]
    E --> F[Generate Hypothesis and Propose Experiment]
    F --> G[Critic Stage 1: Validate Hypothesis]
    G --> H{Stage 1 Verdict}
    H -->|Revise| I[Apply Revision Feedback]
    I --> F
    H -->|Accept| J[Plan Experiment]
    J --> K[Submit Experiment Request]
    K --> L[Experiment Service]
    L --> M[Docker Sandbox Execution]
    M --> N[Retrieve Experiment Results]
    N --> O[Analyze Results]
    O --> P[Critic Stage 2: Validate Results]
    P --> Q{Stage 2 Verdict}
    Q -->|Revise| R[Revise Experiment or Analysis]
    R -->|Change experiment| J
    R -->|Revise interpretation| O
    Q -->|Accept| S[Generate Final Research Artifacts]
    S --> T([End])
```

The diagram describes the proposed orchestration flow. Actual service calls and node implementations will follow the agreed module interfaces.

### 5.2 Node Definitions

| Node | Responsibility |
|---|---|
| `initialize_state` | Creates the initial research state and records task details. |
| `retrieve_evidence` | Retrieves relevant papers and evidence through the existing RAG and research services. |
| `analyze_research` | Analyzes retrieved material and identifies important findings. |
| `detect_research_gaps` | Identifies gaps, limitations and unanswered questions in the available research. |
| `generate_hypothesis` | Generates a research hypothesis and proposes an experiment to test it. |
| `critic_stage_1` | Invokes the independent Critic component to evaluate the hypothesis, its supporting evidence and the proposed experiment. |
| `revise_hypothesis` | Applies Stage 1 feedback to the analysis, hypothesis or experiment proposal. |
| `plan_experiment` | Develops the accepted proposal into an execution plan with datasets, baselines and evaluation metrics. |
| `request_experiment` | Submits an approved experiment request through the Experiment Service. |
| `retrieve_experiment_result` | Retrieves execution status, results and artifacts through the Experiment Service. |
| `analyze_results` | Interprets experiment outputs in relation to the hypothesis. |
| `critic_stage_2` | Invokes the independent Critic component to evaluate experimental results and their interpretation. |
| `revise_experiment` | Revises the experiment plan or analysis when Stage 2 requests changes. |
| `generate_report` | Produces the final research report and associated artifacts. |

### 5.3 Conditional Transitions

The graph uses conditional transitions based on the Critic verdict.

**Stage 1: Hypothesis validation**

- `accept`: Develop the accepted experiment proposal into an execution plan.
- `revise`: Return to hypothesis and experiment proposal generation with specific revision instructions.

**Stage 2: Experiment result validation**

- `accept`: Proceed to final report generation.
- `revise`: Use the Critic's feedback to choose a route. If the experiment must change, return to planning and submit a new run. If only the interpretation needs revision, return to result analysis with the existing experiment ID and result.

The Critic verdict must use the agreed values `accept` or `revise`.

Revision attempts should be bounded by a configurable maximum. If the maximum is reached without acceptance, the workflow should stop with an explicit failure or review-required status rather than continue indefinitely.

## 6. Agent State Definition

LangGraph will maintain a shared state object containing the information required across workflow stages.

The following is a proposed internal state structure:

```python
from typing import Any, TypedDict


class ASRAState(TypedDict, total=False):
    # Research task
    job_id: str
    research_question: str

    # Discovery and retrieval
    paper_ids: list[str]
    retrieved_evidence: list[dict[str, Any]]

    # Research analysis
    analysis: str
    research_gaps: list[str]
    claims: list[dict[str, Any]]
    hypothesis: dict[str, Any]

    # Critic validation
    stage_1_report: dict[str, Any]
    stage_2_report: dict[str, Any]
    revision_instructions: list[str]
    revision_count: int

    # Experiment planning and execution
    experiment_proposal: dict[str, Any]
    experiment_plan: dict[str, Any]
    experiment_request: dict[str, Any]
    experiment_id: str
    experiment_result: dict[str, Any]
    results_analysis: str

    # Final research artifacts
    final_report: dict[str, Any]
    notebook_artifacts: list[dict[str, Any]]
    charts: list[dict[str, Any]]
    citations: list[dict[str, Any]]

    # Workflow management
    status: str
    errors: list[dict[str, Any]]
```

This is an internal orchestration state, not a replacement for the shared API contracts or database schemas.

The implementation should preserve identifiers and field meanings agreed upon by the relevant module owners. Additional fields should be introduced through the normal contract review process.

### 6.1 Job Status Alignment

The workflow should remain compatible with the existing ASRA job lifecycle:

- `queued`
- `discovering`
- `analyzing`
- `validating_hypothesis`
- `experimenting`
- `validating_results`
- `completed`
- `failed`

The internal LangGraph node names do not need to match these external job statuses exactly.

The application layer should map internal execution progress to the agreed job status values.

## 7. Tool Definitions

The agent will interact with other ASRA modules through clearly defined tools.

These tools should call the appropriate service or API rather than independently duplicating module functionality.

The following are proposed logical tool interfaces. Their final request and response fields must be aligned with the corresponding module owners and shared API contracts.

### 7.1 `retrieve_evidence`

**Purpose:** Retrieve relevant research evidence from the RAG module.

**Input:**

```json
{
  "query": "Research question or evidence query",
  "paper_ids": ["paper-1"],
  "top_k": 5
}
```

**Output:**

```json
{
  "results": [
    {
      "paper_id": "paper-1",
      "section_id": "sec-2",
      "paragraph_ids": ["para-4"],
      "text": "Retrieved evidence text.",
      "inline_citations": ["[1]"]
    }
  ]
}
```

The returned identifiers and citation metadata must be preserved for traceability.

### 7.2 `resolve_citations`

**Purpose:** Verify citation references and retrieve source information for claims.

**Input:**

```json
{
  "paper_id": "paper-1",
  "citation_keys": ["[1]"]
}
```

**Output:**

```json
{
  "resolved_citations": [
    {
      "paper_id": "paper-1",
      "citation_key": "[1]",
      "ref_id": "ref-1",
      "title": "Reference title",
      "doi": "DOI if available"
    }
  ]
}
```

A citation should not be treated as verified merely because a reference key exists. The evidence must support the associated claim.

### 7.3 `request_experiment`

**Purpose:** Submit an approved experiment request through the Experiment Service.

**Input:**

```json
{
  "job_id": "job-123",
  "experiment_type": "python",
  "code": "print('Experiment')",
  "parameters": {}
}
```

**Output:**

```json
{
  "experiment_id": "exp-123",
  "status": "queued"
}
```

The Experiment Service is responsible for coordinating execution through the Docker Sandbox.

The experiment request must follow the sandbox's accepted contract and execution restrictions. The agent must not assume that a submitted experiment has completed successfully.

### 7.4 `get_experiment_result`

**Purpose:** Retrieve the result of a previously submitted experiment through the Experiment Service.

**Input:**

```json
{
  "experiment_id": "exp-123"
}
```

**Output:**

```json
{
  "experiment_id": "exp-123",
  "status": "completed",
  "result": {},
  "logs": [],
  "artifacts": []
}
```

The agent should evaluate the returned status before interpreting the result. Failed, incomplete or unavailable experiment results must not be presented as successful findings.

### 7.5 Tool Design Principles

- Use typed input and output schemas wherever possible.
- Validate tool inputs before making service requests.
- Preserve paper, section, paragraph and citation identifiers.
- Handle service errors and timeouts explicitly.
- Do not fabricate missing tool results.
- Keep tool responsibilities separate and narrowly defined.
- Communicate through the agreed service interfaces.
- Avoid directly accessing internal databases or sandbox execution when an existing service owns that responsibility.

## 8. Critic Design

ASRA uses two Critic stages to validate the research workflow at different points.

The Critic is an independent validation component. LangGraph coordinates its invocation and uses its structured response to control workflow transitions.

### 8.1 Critic Stage 1: Hypothesis Validation

This stage evaluates the research analysis before experiment execution.

It should check:

- Whether the hypothesis addresses the research question.
- Whether the hypothesis follows logically from the retrieved evidence.
- Whether important claims have supporting evidence.
- Whether citations point to the correct sources.
- Whether the analysis contains unsupported assumptions.
- Whether contradictory evidence has been considered.
- Whether the identified research gap is relevant.
- Whether the proposed experiment can meaningfully test the hypothesis.

The Critic returns a structured report with a verdict of `accept` or `revise`.

### 8.2 Critic Stage 2: Experiment Result Validation

This stage evaluates the experiment and its interpretation.

It should check:

- Whether the experiment result corresponds to the submitted experiment.
- Whether execution completed successfully.
- Whether the result supports or contradicts the hypothesis.
- Whether the methodology and evaluation metrics are appropriate.
- Whether the interpretation is logically justified.
- Whether limitations and uncertainty are acknowledged.
- Whether conclusions go beyond what the experiment demonstrates.

The Critic returns a structured report with a verdict of `accept` or `revise`.

### 8.3 Critic Report Structure

The proposed structure follows the existing ASRA draft contract:

```json
{
  "stage": "stage_1_hypothesis",
  "verdict": "accept",
  "score": 0.85,
  "issues": [],
  "revision_instructions": null,
  "checked_at": "2026-12-09T10:00:00Z"
}
```

The `stage` field identifies the validation stage. The `verdict` must be either `accept` or `revise`.

The meaning and scoring rubric for `score` must be defined consistently before it is used for automated decisions. It should not be interpreted as a calibrated probability of correctness.

A high score must never override a critical evidence or citation failure.

## 9. Claim and Citation Traceability

Traceability is essential because ASRA produces research claims based on external academic sources.

Each claim should retain a link to the evidence supporting it.

The existing API contract includes evidence fields such as:

- `paper_id`
- `section_id`
- `quote`
- `citation_key`

The parser and RAG structures also preserve paragraph-level identifiers and inline citation metadata.

The agent should preserve these identifiers throughout analysis and Critic validation. Where the existing interfaces permit it, paragraph identifiers should be retained in the claim-evidence chain.

A possible internal evidence record is:

```json
{
  "paper_id": "paper-1",
  "section_id": "sec-4.2",
  "paragraph_id": "para-12",
  "quote": "Supporting evidence extracted from the paper.",
  "citation_key": "[12]"
}
```

The addition of `paragraph_id` to a shared external API contract must be confirmed with the relevant API owners before implementation. It should not be introduced as an undocumented contract change.

The agent must distinguish between:

- A citation that exists in the paper.
- A citation that has been resolved to a reference.
- Evidence that has been retrieved from a source.
- Evidence that actually supports a particular claim.

These are separate validation steps.

## 10. Prompt Templates

The following templates define the initial responsibilities and constraints of the agent. They should be stored separately from application logic so they can be versioned and evaluated.

### 10.1 Main Research Agent System Prompt

```text
You are the ASRA Research Agent, an AI system designed to assist
with scientific research and evidence-based analysis.

Your responsibilities are to:

1. Understand the research question.
2. Analyze the research material provided to you.
3. Identify research gaps and limitations.
4. Generate clear and logically supported claims.
5. Develop research hypotheses based on available evidence.
6. Plan relevant experiments when required.
7. Interpret experiment results returned by the Experiment Service.
8. Follow the instructions returned by the independent Critic.
9. Preserve source and citation information.
10. Produce structured and traceable research outputs.

Rules:

- Do not invent research papers, references, citations, data or results.
- Do not present unsupported assumptions as established facts.
- Use the provided evidence when making source-based claims.
- Clearly distinguish evidence, inference and uncertainty.
- Preserve paper IDs, section IDs, paragraph IDs and citation keys.
- Follow the required output schema.
- If information is insufficient, explicitly state what is missing.
- Do not claim that an experiment succeeded without a successful
  result from the Experiment Service.
- Do not bypass the Critic validation stages.

Your goal is to produce accurate, traceable and reproducible
research outputs.
```

### 10.2 Research Analysis and Hypothesis Prompt

```text
You are performing the research analysis stage of ASRA.

Research Question:
{research_question}

Retrieved Evidence:
{retrieved_evidence}

Previous Critic Feedback, if any:
{revision_instructions}

Tasks:

1. Analyze the retrieved evidence in relation to the research question.
2. Identify relevant findings and disagreements between sources.
3. Identify research gaps, limitations and unanswered questions.
4. Develop claims supported by the supplied evidence.
5. Formulate a clear and testable hypothesis.
6. Populate `experiment_proposal` with a preliminary experiment, the observation it would measure and how that observation would test the hypothesis.

Requirements:

- Every source-based claim must be linked to supporting evidence.
- Preserve the original citation identifiers.
- Do not fabricate missing evidence.
- Distinguish direct evidence from your own interpretation.
- Address all applicable Critic revision instructions.
- Do not claim that a proposed experiment has already been executed.

Return the result in the required structured output format.
```

### 10.3 Critic Stage 1 Prompt

```text
You are the ASRA Stage 1 Critic.

Your task is to evaluate the proposed research hypothesis, its supporting
evidence and the preliminary experiment before execution planning.

Research Question:
{research_question}

Research Gaps:
{research_gaps}

Analysis:
{analysis}

Claims:
{claims}

Hypothesis:
{hypothesis}

Proposed Experiment:
{experiment_proposal}

Retrieved Evidence:
{retrieved_evidence}

Evaluate:

1. Relevance to the research question.
2. Logical consistency of the analysis.
3. Adequacy of supporting evidence.
4. Accuracy and traceability of citations.
5. Unsupported assumptions or claims.
6. Contradictory or overlooked evidence.
7. Relevance of the identified research gap.
8. Whether the proposed experiment can meaningfully test
   the hypothesis.

Return:

- verdict: accept or revise
- score: evaluation score using the agreed rubric
- issues: list of identified problems
- revision_instructions: specific actions required for revision

Do not accept a hypothesis merely because it sounds plausible.
Do not invent evidence or citations.

Return only the required structured output.
```

### 10.4 Critic Stage 2 Prompt

```text
You are the ASRA Stage 2 Critic.

Your task is to evaluate the experiment execution and the
interpretation of its results.

Research Question:
{research_question}

Hypothesis:
{hypothesis}

Experiment Plan:
{experiment_plan}

Experiment Request:
{experiment_request}

Experiment Result:
{experiment_result}

Results Analysis:
{results_analysis}

Evaluate:

1. Whether the experiment completed successfully.
2. Whether the result corresponds to the requested experiment.
3. Whether the result supports or contradicts the hypothesis.
4. Whether the methodology and evaluation metrics are appropriate.
5. Whether the interpretation is logically justified.
6. Whether limitations and uncertainty are acknowledged.
7. Whether the conclusions exceed the available evidence.

Return:

- verdict: accept or revise
- score: evaluation score using the agreed rubric
- issues: list of identified problems
- revision_instructions: specific actions required for revision

Do not treat failed or incomplete execution as a successful result.
When requesting a revision, specify whether the experiment needs to change
or the existing result needs a revised interpretation.
Do not invent experimental observations.
Do not claim that the hypothesis is proven when the result
only provides limited supporting evidence.

Return only the required structured output.
```

### 10.5 Revision Prompt

```text
You are revising an ASRA research analysis based on Critic feedback.

Previous Analysis:
{previous_analysis}

Critic Issues:
{issues}

Revision Instructions:
{revision_instructions}

Available Evidence:
{retrieved_evidence}

Tasks:

1. Address each Critic issue.
2. Correct unsupported or logically inconsistent claims.
3. Improve evidence and citation traceability.
4. Preserve valid findings from the previous analysis.
5. Do not introduce unsupported claims.
6. If an issue cannot be resolved using available evidence,
   explicitly identify the missing information.

Return the revised analysis using the required output schema.
```

## 11. Structured Output and Validation

The agent should use structured outputs for information passed between workflow stages.

Where supported, model responses should be constrained to the expected JSON schema. The application must still validate the response before using it.

Validation should include:

- Valid JSON syntax.
- Required fields being present.
- Correct field types.
- Valid enum values, including `accept` and `revise`.
- Correct identifiers and references.
- Non-empty content where required.
- Consistency between the Critic verdict and revision instructions.

If a model returns invalid output, the application should attempt a controlled correction or retry. If validation still fails, the workflow should record the error and stop or enter an appropriate failure state.

Model-generated JSON must not be trusted without application-side validation.

The agent's internal state and tool interfaces must remain separate from the external parser, RAG, Critic and Experiment Service contracts.

## 12. Error Handling and Workflow Controls

The agent workflow should account for failures across both model execution and external services.

| Scenario | Expected handling |
|---|---|
| LLM service unavailable | Record the error and retry according to configured limits. |
| Invalid model output | Validate, attempt controlled correction and stop if still invalid. |
| Retrieval service failure | Record the failure; do not invent evidence. |
| No relevant evidence found | Report insufficient evidence and avoid unsupported conclusions. |
| Citation cannot be resolved | Mark the citation as unresolved and prevent unsupported verification. |
| Critic service unavailable | Record the failure and do not bypass validation. |
| Experiment request rejected | Record the rejection and do not proceed as if execution started. |
| Experiment still running | Wait or poll according to the Experiment Service API contract. |
| Experiment fails | Record the failure and prevent result validation from treating it as success. |
| Critic requests revision | Return to the appropriate graph node with explicit feedback. |
| Maximum revision count reached | Stop the loop and mark the job as failed or requiring review. |

Retry counts, timeouts and revision limits should be configurable.

The workflow must also prevent accidental infinite loops and avoid repeating expensive operations unnecessarily.

## 13. Testing and Evaluation Plan

Before finalizing the LLM choice, the candidate models should be evaluated through a common ASRA test set.

| Test | What it evaluates |
|---|---|
| Research question analysis | Understanding and relevance |
| Paper summarisation | Accuracy and completeness |
| Evidence extraction | Correct identification of supporting passages |
| Research gap identification | Ability to identify meaningful gaps |
| Hypothesis generation | Logical reasoning and testability |
| Citation verification | Citation and source traceability |
| Critic Stage 1 | Detection of unsupported or weak hypotheses |
| Experiment interpretation | Correct interpretation of returned results |
| Critic Stage 2 | Detection of invalid conclusions |
| Structured JSON generation | Schema compliance |
| Revision loop | Ability to address feedback |
| Repeated execution | Consistency and stability |
| Runtime measurement | Latency and resource usage |

Evaluation results should be recorded for each model using the same test cases.

The team should compare both output quality and operational performance. A model that is faster but frequently produces invalid structured output or unsupported claims may be unsuitable for the research workflow.

The final model choice should be documented with measured results and the reasons for selecting it.

## 14. Implementation Boundaries

This design defines the Agents & Critic orchestration layer. It does not replace the responsibilities of other ASRA modules.

| Component | Responsibility |
|---|---|
| Discovery Service | Finding and collecting relevant research papers |
| Document Intelligence | Converting academic papers into structured representations |
| RAG Pipeline | Chunking, embedding, indexing and retrieving evidence |
| Research Agent | Analyzing evidence, identifying gaps and generating hypotheses |
| Critic | Independently evaluating hypotheses, evidence and experiment results |
| Experiment Service | Managing experiment requests, execution coordination and result retrieval |
| Docker Sandbox | Executing approved experiments in an isolated environment |
| Research Memory | Persisting research data and workflow information |
| API Gateway | Coordinating requests and asynchronous job execution |
| Frontend | Presenting the research workflow and its outputs |

The Agents & Critic subsystem coordinates these components through their agreed interfaces. It should not independently implement duplicate versions of discovery, parsing, retrieval, experiment execution, sandbox management or persistence.

### 14.1 Repository Placement

The proposed design document belongs in:

```text
docs/
└── agents/
    └── agent-design.md
```

The actual Python implementation will belong in the existing architecture location:

```text
backend/
└── app/
    └── services/
        └── agents/
```

Documentation and implementation should remain separate.

## 15. Decisions and Items Requiring Validation

| Item | Current decision or status |
|---|---|
| LLM runtime | Ollama selected |
| Candidate models | Qwen 3.5 9B, Qwen 3 8B and Llama 3 8B |
| Final LLM | Deferred until ASRA-specific testing |
| Agent framework | LangGraph selected |
| Workflow structure | Research analysis, gap detection, hypothesis generation and two-stage Critic validation |
| Critic integration | Independent Critic component invoked by LangGraph |
| Experiment integration | Experiment Service coordinates Docker Sandbox execution |
| Critic verdicts | `accept` and `revise` |
| Tool interfaces | Proposed here; align with module API owners |
| Internal agent state | Proposed here; must map to existing job lifecycle |
| Critic score | Scoring rubric requires agreement |
| Paragraph-level evidence linkage | Preserve internally; shared contract changes require approval |
| Retry and revision limits | Must be configured during implementation |
| Model evaluation | Required before final model selection |

## 16. References

- **Ollama Documentation:** https://docs.ollama.com/
- **Ollama Model Library:** https://ollama.com/library
- **LangGraph Documentation:** https://docs.langchain.com/oss/python/langgraph/overview
- **LangGraph Graph API:** https://docs.langchain.com/oss/python/langgraph/graph-api
- **ASRA Repository:** https://github.com/MIC-AIML-Build-Cycle-2026-27/ASRA
- **ASRA Cross-Module API Contract:** `docs/contracts/api-contract.md`
- **ASRA Parsed Paper Document Schema:** `docs/contracts/parsed-paper-document.schema.json`

---

## 17. Conclusion

LangGraph is selected as the orchestration framework for ASRA because its stateful graph architecture supports the project's multi-stage research workflow, conditional validation and controlled revision loops.

Ollama is selected as the LLM runtime. Qwen 3.5 9B, Qwen 3 8B and Llama 3 8B will remain candidate models until they have been evaluated against the same ASRA-specific tasks.

The proposed state graph, tools and prompts establish the initial design for the Agents & Critic subsystem. The workflow maintains the independent Critic service boundary and communicates with the Experiment Service rather than bypassing the existing architecture.

All proposed interfaces must remain consistent with the existing ASRA module boundaries and shared API contracts.

**The final LLM will be selected based on measured project performance, not assumptions based on model size or general capabilities.**
