"use client";

import { useEffect, useRef, useState } from "react";
import { DEPTHS, MODES, type DepthId, type ModeId } from "./data";
import { ArrowUpIcon, CloseIcon, PaperclipIcon, StopIcon } from "./icons";
import { MicIcon } from "./icons-more";
import { Menu } from "./menu";
import { useSpeech } from "./use-speech";

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  mode: ModeId;
  onMode: (m: ModeId) => void;
  depth: DepthId;
  onDepth: (d: DepthId) => void;
  files: string[];
  onFiles: (f: string[]) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  followUp?: boolean;
};

const MAX_HEIGHT = 200;

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  busy,
  mode,
  onMode,
  depth,
  onDepth,
  files,
  onFiles,
  textareaRef,
  followUp = false,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const placeholder = followUp
    ? "Ask a follow-up"
    : (MODES.find((m) => m.id === mode)?.placeholder ?? "Ask a research question");
  const canSend = value.trim().length > 0;
  const speech = useSpeech({ getText: () => value, onText: onChange });
  const shownPlaceholder = speech.listening && !value ? "Listening. Start speaking." : placeholder;

  // Grow with the content, then scroll after MAX_HEIGHT.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [value, textareaRef]);

  const send = () => {
    speech.stop();
    onSend();
  };

  const submit = () => {
    if (busy) onStop();
    else if (canSend) send();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={`rounded-[28px] border bg-paper/85 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.25)] backdrop-blur-md transition-colors ${
        focused ? "border-ink/40" : "border-rule"
      }`}
    >
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2 px-4 pt-4" aria-label="Attached files">
          {files.map((name) => (
            <li
              key={name}
              className="inline-flex max-w-[220px] items-center gap-2 rounded-full bg-accent-soft py-1 pl-3 pr-1.5 text-[13px] text-body"
            >
              <span className="truncate">{name}</span>
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() => onFiles(files.filter((f) => f !== name))}
                className="grid size-5 shrink-0 place-items-center rounded-full text-graphite transition-colors hover:bg-ink/10 hover:text-ink"
              >
                <CloseIcon className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <label htmlFor="chat-input" className="sr-only">
        Ask a research question
      </label>
      <textarea
        id="chat-input"
        ref={textareaRef}
        rows={1}
        value={value}
        placeholder={shownPlaceholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (!busy && canSend) send();
          }
        }}
        className="no-ring block w-full resize-none bg-transparent px-5 pb-2 pt-5 text-[16px] leading-relaxed text-ink outline-none placeholder:text-faint"
      />

      {speech.error && (
        <p role="alert" className="px-5 pb-1 text-[13px] text-danger">
          {speech.error}
        </p>
      )}

      <div className="flex items-center gap-1 px-3 pb-3">
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            const names = Array.from(e.target.files ?? []).map((f) => f.name);
            onFiles(Array.from(new Set([...files, ...names])));
            e.target.value = "";
          }}
        />
        <button
          type="button"
          aria-label="Attach files"
          onClick={() => fileRef.current?.click()}
          className="grid size-9 place-items-center rounded-full text-body transition-colors hover:bg-ink/5 hover:text-ink"
        >
          <PaperclipIcon />
        </button>

        <Menu label="Task" value={mode} options={MODES} onChange={onMode} />

        <div className="ml-auto flex items-center gap-1">
          <Menu label="Depth" value={depth} options={[...DEPTHS]} onChange={onDepth} align="right" />
          {speech.supported && (
            <button
              type="button"
              aria-label={speech.listening ? "Stop voice input" : "Start voice input"}
              aria-pressed={speech.listening}
              title={speech.listening ? "Stop voice input" : "Voice input"}
              onClick={speech.toggle}
              className="relative grid size-10 place-items-center rounded-full text-body transition-colors hover:bg-ink/5 hover:text-ink aria-pressed:bg-danger/10 aria-pressed:text-danger"
            >
              {speech.listening && (
                <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-danger/20 motion-reduce:hidden" />
              )}
              <MicIcon className="relative size-[18px]" />
            </button>
          )}
          <button
            type="submit"
            disabled={!busy && !canSend}
            aria-label={busy ? "Stop" : "Send"}
            className="grid size-10 place-items-center rounded-full bg-accent text-on-accent transition duration-300 hover:bg-accent-strong active:translate-y-px disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-faint"
          >
            {busy ? <StopIcon className="size-4" /> : <ArrowUpIcon />}
          </button>
        </div>
      </div>
    </form>
  );
}
