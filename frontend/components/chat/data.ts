/**
 * Static preview data. Nothing here talks to a backend: the modes, the
 * progress steps and the sample reply are placeholders until the API exists.
 */

export type ModeId = "literature" | "gaps" | "experiment" | "report";

export const MODES: { id: ModeId; label: string; hint: string; placeholder: string }[] = [
  {
    id: "literature",
    label: "Map the literature",
    hint: "Find and summarise the key papers",
    placeholder: "Which methods reduce hallucination in LLM summarisers?",
  },
  {
    id: "gaps",
    label: "Find open gaps",
    hint: "See what the field has not answered yet",
    placeholder: "What is still unsolved in protein structure prediction?",
  },
  {
    id: "experiment",
    label: "Run an experiment",
    hint: "Test a hypothesis in a sandbox",
    placeholder: "Does batch size change convergence on a small ResNet?",
  },
  {
    id: "report",
    label: "Draft a report",
    hint: "Write up findings with linked evidence",
    placeholder: "Summarise recent work on solid-state battery electrolytes",
  },
];

export const DEPTHS = [
  { id: "quick", label: "Quick", hint: "A fast overview" },
  { id: "standard", label: "Standard", hint: "Balanced depth" },
  { id: "deep", label: "Deep", hint: "Reads more sources, takes longer" },
] as const;

export type DepthId = (typeof DEPTHS)[number]["id"];

export const STEPS = [
  "Searching the literature",
  "Reading and ranking sources",
  "Finding open gaps",
  "Writing the answer",
];

export type Source = { id: number; title: string; meta: string };

export type Message =
  | { id: string; role: "user"; text: string; files: string[] }
  | {
      id: string;
      role: "assistant";
      status: "working" | "done" | "stopped";
      step: number;
      /** Paragraphs. `[1]` style markers link to the matching source. */
      text: string[];
      sources: Source[];
      feedback: "up" | "down" | null;
    };

/** Placeholder answer shaped like a real one. Replace once the backend exists. */
export function sampleAnswer(question: string, mode: ModeId): { text: string[]; sources: Source[] } {
  const topic = question.length > 90 ? `${question.slice(0, 87)}...` : question;
  const lead: Record<ModeId, string> = {
    literature: `Here is how I would map the literature on “${topic}”.`,
    gaps: `Here is where I would look for open gaps around “${topic}”.`,
    experiment: `Here is how I would test “${topic}” in a sandbox.`,
    report: `Here is the outline I would use for a report on “${topic}”.`,
  };
  return {
    text: [
      lead[mode],
      "I would start with the most cited recent papers [1], then group them by method [2] and note where their results disagree [3]. Anything that only one paper claims gets flagged, so you can see what is well supported and what is not.",
      "Every claim in the final answer links to the passage it came from. If you want, I can go deeper on one group of papers, list the open questions, or turn this into a short report.",
    ],
    sources: [
      { id: 1, title: "Sample source one", meta: "Journal, 2025" },
      { id: 2, title: "Sample source two", meta: "arXiv, 2024" },
      { id: 3, title: "Sample source three", meta: "Conference, 2023" },
    ],
  };
}

export function messageToMarkdown(m: Message) {
  if (m.role === "user") return `**You**\n\n${m.text}`;
  const sources = m.sources.length
    ? `\n\n**Sources**\n${m.sources.map((s) => `${s.id}. ${s.title} (${s.meta})`).join("\n")}`
    : "";
  return `**ASRA**\n\n${m.text.join("\n\n")}${sources}`;
}
