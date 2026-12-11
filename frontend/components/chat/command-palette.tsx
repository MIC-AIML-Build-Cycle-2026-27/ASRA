"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MODES, type ModeId } from "./data";
import { SearchIcon } from "./icons";
import type { Chat } from "./store";

type Item = { id: string; label: string; group: string; run: () => void };

export type PaletteActions = {
  chats: Chat[];
  newChat: () => void;
  setMode: (id: ModeId) => void;
  openChat: (id: string) => void;
};

function buildItems({ chats, newChat, setMode, openChat }: PaletteActions): Item[] {
  return [
    { id: "new", label: "New chat", group: "Actions", run: newChat },
    ...MODES.map((m) => ({ id: `mode-${m.id}`, label: m.label, group: "Tasks", run: () => setMode(m.id) })),
    ...[...chats]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((c) => ({ id: c.id, label: c.title, group: "Chats", run: () => openChat(c.id) })),
  ];
}

export function CommandPalette({ actions, onClose }: { actions: PaletteActions; onClose: () => void }) {
  const items = useMemo(() => buildItems(actions), [actions]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => i.label.toLowerCase().includes(q)) : items;
  }, [items, query]);

  const index = Math.min(active, Math.max(0, results.length - 1));

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [index, results]);

  const choose = (item?: Item) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/20 px-4 pt-[14vh] backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="pop w-full max-w-[560px] origin-top overflow-hidden rounded-2xl border border-rule bg-paper shadow-[0_30px_80px_-20px_rgba(0,0,0,0.35)]"
      >
        <div className="flex items-center gap-3 border-b border-rule px-4">
          <SearchIcon className="size-[18px] text-graphite" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive(Math.min(results.length - 1, index + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive(Math.max(0, index - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(results[index]);
              }
            }}
            placeholder="Search chats and tasks"
            aria-label="Search chats and tasks"
            className="no-ring h-14 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-faint"
          />
          <kbd className="rounded-md border border-rule px-1.5 py-0.5 text-[11px] text-graphite">Esc</kbd>
        </div>

        <ul ref={listRef} className="max-h-[340px] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-3 py-8 text-center text-[14px] text-graphite">
              Nothing matches “{query}”. Try a different word.
            </li>
          )}
          {results.map((item, i) => {
            const newGroup = i === 0 || results[i - 1].group !== item.group;
            return (
              <li key={item.id}>
                {newGroup && <p className="px-3 pb-1 pt-2 text-[12.5px] text-graphite">{item.group}</p>}
                <button
                  type="button"
                  data-active={i === index}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(item)}
                  className="flex h-10 w-full items-center rounded-xl px-3 text-left text-[15px] text-body data-[active=true]:bg-accent-soft data-[active=true]:text-ink"
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
