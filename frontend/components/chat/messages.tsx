"use client";

import { useState } from "react";
import { messageToMarkdown, STEPS, type Message } from "./data";
import { CheckIcon, ChevronDownIcon, CopyIcon, PaperclipIcon } from "./icons";
import { LogoMark } from "@/components/brand/logo-mark";
import { DotsVerticalIcon, RefreshIcon, ThumbDownIcon, ThumbUpIcon, TrashIcon } from "./icons-more";
import { Dropdown, MenuItem } from "./menu-kit";

type Actions = {
  onRegenerate: (id: string) => void;
  onFeedback: (id: string, value: "up" | "down" | null) => void;
  onDelete: (id: string) => void;
};

export function MessageList({ messages, ...actions }: { messages: Message[] } & Actions) {
  return (
    <ol className="mx-auto flex w-full max-w-[760px] flex-col gap-9 px-5 pb-8 pt-4">
      {messages.map((m) => (
        <li key={m.id}>
          {m.role === "user" ? <UserMessage message={m} /> : <AssistantMessage message={m} {...actions} />}
        </li>
      ))}
    </ol>
  );
}

function UserMessage({ message }: { message: Extract<Message, { role: "user" }> }) {
  return (
    <div className="flex flex-col items-end gap-2">
      {message.files.length > 0 && (
        <ul className="flex flex-wrap justify-end gap-2" aria-label="Attached files">
          {message.files.map((f) => (
            <li
              key={f}
              className="inline-flex max-w-[240px] items-center gap-2 rounded-full border border-rule px-3 py-1 text-[13px] text-body"
            >
              <PaperclipIcon className="size-3.5 shrink-0 text-graphite" />
              <span className="truncate">{f}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-3xl bg-accent-soft px-5 py-3 text-[16px] leading-relaxed text-ink">
        {message.text}
      </p>
    </div>
  );
}

/** Turns `[2]` markers into small links that jump to the matching source card. */
function Cited({ text, messageId, titles }: { text: string; messageId: string; titles: Map<number, string> }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\[(\d+)\]$/.exec(part);
        if (!m) return part;
        const n = Number(m[1]);
        const title = titles.get(n);
        if (!title) return part;
        return (
          <button
            key={i}
            type="button"
            title={title}
            aria-label={`Source ${n}: ${title}`}
            onClick={() => {
              const el = document.getElementById(`src-${messageId}-${n}`);
              el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
              el?.focus({ preventScroll: true });
            }}
            className="mx-0.5 -translate-y-0.5 rounded-md bg-accent-soft px-1.5 align-baseline text-[11.5px] leading-5 text-ink transition-colors hover:bg-ink hover:text-white"
          >
            {n}
          </button>
        );
      })}
    </>
  );
}

function AssistantMessage({ message, onRegenerate, onFeedback, onDelete }: { message: Extract<Message, { role: "assistant" }> } & Actions) {
  const [copied, setCopied] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const working = message.status === "working";
  const titles = new Map(message.sources.map((s) => [s.id, s.title]));

  const copy = async (markdown = false) => {
    try {
      await navigator.clipboard.writeText(markdown ? messageToMarkdown(message) : message.text.join("\n\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Clipboard can be blocked; nothing to do. */
    }
  };

  const iconBtn =
    "grid size-8 place-items-center rounded-lg text-graphite transition-colors hover:bg-ink/5 hover:text-ink aria-pressed:text-ink";

  return (
    <article aria-label="ASRA reply">
      <div className="mb-3 flex items-center gap-2 text-[14px] text-graphite">
        <LogoMark className="size-5" />
        ASRA
      </div>

      {(working || message.step > 0) && (
        <div className="mb-4">
          {working ? (
            <ul className="flex flex-col gap-1.5" aria-label="Progress" aria-live="polite">
              {STEPS.slice(0, message.step + 1).map((s, i) => {
                const done = i < message.step;
                return (
                  <li key={s} className="flex items-center gap-2.5 text-[14px] text-graphite">
                    {done ? (
                      <CheckIcon className="size-3.5 text-ink" />
                    ) : (
                      <span aria-hidden className="grid size-3.5 place-items-center">
                        <span className="size-1.5 animate-pulse rounded-full bg-ink" />
                      </span>
                    )}
                    <span className={done ? "" : "text-ink"}>{s}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <>
              <button
                type="button"
                aria-expanded={showSteps}
                onClick={() => setShowSteps((s) => !s)}
                className="inline-flex items-center gap-1.5 text-[13.5px] text-graphite transition-colors hover:text-ink"
              >
                Worked through {STEPS.length} steps
                <ChevronDownIcon className={`size-3.5 transition-transform ${showSteps ? "rotate-180" : ""}`} />
              </button>
              {showSteps && (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {STEPS.map((s) => (
                    <li key={s} className="flex items-center gap-2.5 text-[14px] text-graphite">
                      <CheckIcon className="size-3.5 text-ink" />
                      {s}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {message.text.length > 0 && (
        <div className="flex flex-col gap-4 text-[16px] leading-[1.75] text-body">
          {message.text.map((p, i) => (
            <p key={i}>
              <Cited text={p} messageId={message.id} titles={titles} />
            </p>
          ))}
        </div>
      )}

      {message.status === "stopped" && <p className="mt-3 text-[14px] text-graphite">Stopped. Ask again to continue.</p>}

      {message.sources.length > 0 && !working && (
        <section aria-label="Sources" className="mt-6">
          <h3 className="mb-2 text-[13px] text-graphite">Sources</h3>
          <ul className="grid gap-2 sm:grid-cols-3">
            {message.sources.map((s) => (
              <li key={s.id}>
                <a
                  id={`src-${message.id}-${s.id}`}
                  href="#"
                  onClick={(e) => e.preventDefault()}
                  className="block h-full rounded-2xl border border-rule p-3 transition-colors hover:border-ink/40 focus-visible:border-ink"
                >
                  <span className="mb-1 grid size-5 place-items-center rounded-md bg-accent-soft text-[11px] text-ink">
                    {s.id}
                  </span>
                  <span className="block text-[14px] leading-snug text-ink">{s.title}</span>
                  <span className="mt-0.5 block text-[12.5px] text-graphite">{s.meta}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!working && (
        <div className="mt-4 flex items-center gap-0.5">
          <button type="button" aria-label={copied ? "Copied" : "Copy reply"} title="Copy" onClick={() => copy()} className={iconBtn}>
            {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
          </button>
          <button type="button" aria-label="Regenerate reply" title="Regenerate" onClick={() => onRegenerate(message.id)} className={iconBtn}>
            <RefreshIcon />
          </button>
          <button
            type="button"
            aria-label="Good reply"
            title="Good reply"
            aria-pressed={message.feedback === "up"}
            onClick={() => onFeedback(message.id, message.feedback === "up" ? null : "up")}
            className={iconBtn}
          >
            <ThumbUpIcon filled={message.feedback === "up"} />
          </button>
          <button
            type="button"
            aria-label="Bad reply"
            title="Bad reply"
            aria-pressed={message.feedback === "down"}
            onClick={() => onFeedback(message.id, message.feedback === "down" ? null : "down")}
            className={iconBtn}
          >
            <ThumbDownIcon filled={message.feedback === "down"} />
          </button>
          <Dropdown
            label="More actions"
            direction="up"
            className="w-56"
            trigger={({ open, toggle }) => (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="More actions"
                title="More"
                onClick={toggle}
                className={`${iconBtn} aria-expanded:bg-ink/5 aria-expanded:text-ink`}
              >
                <DotsVerticalIcon />
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuItem
                  icon={<CopyIcon />}
                  onClick={() => {
                    copy(true);
                    close();
                  }}
                >
                  Copy as Markdown
                </MenuItem>
                <MenuItem
                  icon={<TrashIcon />}
                  danger
                  onClick={() => {
                    onDelete(message.id);
                    close();
                  }}
                >
                  Delete reply
                </MenuItem>
              </>
            )}
          </Dropdown>
        </div>
      )}
    </article>
  );
}
