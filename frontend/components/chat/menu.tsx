"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon } from "./icons";

type Option<T extends string> = { id: T; label: string; hint?: string };

/**
 * Small single-choice dropdown. Closes on outside click and Escape, and keeps
 * focus on the trigger so it stays usable from the keyboard.
 */
export function Menu<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
  align = "left",
  direction = "up",
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (id: T) => void;
  icon?: React.ReactNode;
  align?: "left" | "right";
  direction?: "up" | "down";
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((o) => o.id === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-full px-2.5 sm:gap-2 sm:px-3 text-[14px] text-body transition-colors hover:bg-ink/5 hover:text-ink aria-expanded:bg-ink/5 aria-expanded:text-ink"
      >
        {icon}
        <span className="truncate whitespace-nowrap">{current.label}</span>
        <ChevronDownIcon className={`size-3.5 text-faint transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className={`pop absolute z-30 w-64 rounded-2xl border border-rule bg-paper p-1.5 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.18)] ${
            align === "right" ? "right-0" : "left-0"
          } ${direction === "up" ? "bottom-full mb-2 origin-bottom" : "top-full mt-2 origin-top"}`}
        >
          {options.map((o) => (
            <li key={o.id} role="option" aria-selected={o.id === value}>
              <button
                type="button"
                onClick={() => {
                  onChange(o.id);
                  setOpen(false);
                }}
                className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-accent-soft"
              >
                <span className="flex-1">
                  <span className="block text-[14px] text-ink">{o.label}</span>
                  {o.hint && <span className="mt-0.5 block text-[12.5px] leading-snug text-graphite">{o.hint}</span>}
                </span>
                {o.id === value && <CheckIcon className="mt-1 size-3.5 text-ink" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
