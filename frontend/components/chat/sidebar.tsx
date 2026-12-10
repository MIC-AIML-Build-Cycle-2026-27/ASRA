"use client";

import Link from "next/link";
import { useState } from "react";
import { Wordmark } from "@/components/brand/wordmark";
import { initialsOf, useProfile } from "@/components/profile";
import { EditIcon, FolderIcon, LogoutIcon, SearchIcon, SidebarIcon } from "./icons";
import { ChevronRightIcon, FolderPlusIcon, SettingsIcon } from "./icons-more";
import { Dropdown, MenuDivider, MenuItem } from "./menu-kit";
import type { SettingsTab } from "./settings-dialog";
import { chatActions, type Chat, type Project } from "./store";

const row =
  "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[14.5px] text-body transition-colors hover:bg-ink/5 hover:text-ink";

function Avatar({ size = "md" }: { size?: "md" | "lg" }) {
  const { name } = useProfile();
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full bg-solid text-on-solid ${
        size === "lg" ? "size-11 text-[15px]" : "size-9 text-[13px]"
      }`}
    >
      {initialsOf(name)}
    </span>
  );
}

/** Account popup, shared by the full sidebar and the collapsed rail. */
function ProfileMenu({ variant, onSettings }: { variant: "full" | "rail"; onSettings: (tab?: SettingsTab) => void }) {
  const profile = useProfile();
  return (
    <Dropdown
      label="Account"
      direction="up"
      className={variant === "full" ? "w-full" : "w-[264px]"}
      trigger={({ open, toggle }) =>
        variant === "full" ? (
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={toggle}
            className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-ink/5 aria-expanded:bg-ink/5"
          >
            <Avatar />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] text-ink">{profile.name}</span>
              <span className="block truncate text-[12.5px] text-graphite">{profile.email || "AIML Team"}</span>
            </span>
            <ChevronRightIcon className={`size-3.5 text-faint transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
          </button>
        ) : (
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label="Account"
            title="Account"
            onClick={toggle}
            className="grid size-11 place-items-center rounded-xl transition-colors hover:bg-ink/5 aria-expanded:bg-ink/5"
          >
            <Avatar />
          </button>
        )
      }
    >
      {(close) => (
        <>
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            <Avatar size="lg" />
            <span className="min-w-0">
              <span className="block truncate text-[15px] text-ink">{profile.name}</span>
              <span className="block truncate text-[13px] text-graphite">{profile.email || "No email added yet"}</span>
            </span>
          </div>
          <MenuDivider />
          <MenuItem
            icon={<SettingsIcon />}
            onClick={() => {
              close();
              onSettings();
            }}
          >
            Settings
          </MenuItem>
          <Link
            role="menuitem"
            href="/login"
            className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-[14.5px] text-body transition-colors hover:bg-accent-soft hover:text-ink"
          >
            <LogoutIcon className="size-4 text-graphite" />
            Sign out
          </Link>
        </>
      )}
    </Dropdown>
  );
}

type Handlers = {
  onNew: () => void;
  onSearch: () => void;
  onSettings: (tab?: SettingsTab) => void;
};

type Props = Handlers & {
  chats: Chat[];
  projects: Project[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
};

export function Sidebar({ chats, projects, activeId, onNew, onSearch, onSelect, onClose, onSettings }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  const pinned = sorted.filter((c) => c.pinned);
  const loose = sorted.filter((c) => !c.pinned && !c.projectId);

  const chatRow = (c: Chat, indent = false) => (
    <li key={c.id}>
      <button
        type="button"
        aria-current={activeId === c.id ? "true" : undefined}
        onClick={() => onSelect(c.id)}
        className={`${row} h-9 aria-[current=true]:bg-ink/5 aria-[current=true]:text-ink ${indent ? "pl-10" : ""}`}
      >
        <span className="truncate">{c.title}</span>
      </button>
    </li>
  );

  const addProject = () => {
    const name = draft.trim();
    if (name) {
      const id = chatActions.addProject(name);
      setOpen((o) => ({ ...o, [id]: true }));
    }
    setDraft("");
    setAdding(false);
  };

  const label = "px-3 pb-1 text-[12.5px] text-graphite";

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between pl-5 pr-3">
        <Wordmark href="/chat" />
        <button
          type="button"
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          onClick={onClose}
          className="grid size-9 place-items-center rounded-lg text-graphite transition-colors hover:bg-ink/5 hover:text-ink"
        >
          <SidebarIcon />
        </button>
      </div>

      <nav aria-label="Chats" className="flex min-h-0 flex-1 flex-col px-3">
        <button type="button" onClick={onNew} className={row}>
          <EditIcon className="size-[18px] text-graphite" />
          New chat
        </button>
        <button type="button" onClick={onSearch} className={row}>
          <SearchIcon className="size-[18px] text-graphite" />
          Search
          <kbd className="ml-auto rounded-md border border-rule px-1.5 py-0.5 font-sans text-[11px] text-graphite">
            Ctrl K
          </kbd>
        </button>

        <div className="sidebar-scroll -mx-1 mt-5 min-h-0 flex-1 overflow-y-auto px-1 pb-4">
          <div className="flex items-center justify-between pb-1">
            <h2 className={label}>Projects</h2>
            <button
              type="button"
              aria-label="New project"
              title="New project"
              onClick={() => setAdding(true)}
              className="grid size-7 place-items-center rounded-lg text-graphite transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <FolderPlusIcon className="size-4" />
            </button>
          </div>

          {adding && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addProject();
              }}
              className="pb-1"
            >
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={addProject}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setDraft("");
                    setAdding(false);
                  }
                }}
                aria-label="Project name"
                placeholder="Project name"
                className="no-ring h-10 w-full rounded-xl border border-ink/30 bg-paper px-3 text-[14.5px] text-ink outline-none placeholder:text-faint"
              />
            </form>
          )}

          <ul>
            {projects.map((p) => {
              const all = sorted.filter((c) => c.projectId === p.id);
              const expanded = open[p.id] ?? true;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen((o) => ({ ...o, [p.id]: !expanded }))}
                    className={row}
                  >
                    <FolderIcon className="size-[18px] text-graphite" />
                    <span className="truncate">{p.name}</span>
                    <span className="ml-auto text-[12.5px] text-faint">{all.length}</span>
                    <ChevronRightIcon className={`size-3.5 text-faint transition-transform ${expanded ? "rotate-90" : ""}`} />
                  </button>
                  {expanded && <ul>{all.filter((c) => !c.pinned).map((c) => chatRow(c, true))}</ul>}
                </li>
              );
            })}
          </ul>

          {pinned.length > 0 && (
            <section className="mt-5">
              <h2 className={label}>Pinned</h2>
              <ul>{pinned.map((c) => chatRow(c))}</ul>
            </section>
          )}

          <section className="mt-5">
            <h2 className={label}>Recent</h2>
            {loose.length === 0 ? (
              <p className="px-3 py-1 text-[13.5px] leading-snug text-faint">Chats you start will show up here.</p>
            ) : (
              <ul>{loose.map((c) => chatRow(c))}</ul>
            )}
          </section>
        </div>
      </nav>

      <div className="shrink-0 border-t border-rule p-3">
        <ProfileMenu variant="full" onSettings={onSettings} />
      </div>
    </div>
  );
}

const railBtn =
  "grid size-11 place-items-center rounded-xl text-graphite transition-colors hover:bg-ink/5 hover:text-ink";

/** What the sidebar shrinks to: the same actions, icons only. */
export function Rail({ onNew, onSearch, onSettings, onExpand }: Handlers & { onExpand: () => void }) {
  return (
    <div className="flex h-full flex-col items-center py-3">
      <button type="button" aria-label="Expand sidebar" title="Expand sidebar" onClick={onExpand} className={railBtn}>
        <SidebarIcon />
      </button>
      <div className="mt-4 flex flex-col gap-1">
        <button type="button" aria-label="New chat" title="New chat" onClick={onNew} className={railBtn}>
          <EditIcon className="size-[18px]" />
        </button>
        <button type="button" aria-label="Search" title="Search" onClick={onSearch} className={railBtn}>
          <SearchIcon className="size-[18px]" />
        </button>
      </div>
      <div className="mt-auto">
        <ProfileMenu variant="rail" onSettings={onSettings} />
      </div>
    </div>
  );
}
