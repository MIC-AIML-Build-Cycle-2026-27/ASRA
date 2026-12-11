"use client";

import { useState } from "react";
import { messageToMarkdown } from "./data";
import { CheckIcon, CopyIcon, EditIcon, FolderIcon, SidebarIcon } from "./icons";
import { ChevronRightIcon, DotsIcon, PinIcon, ShareIcon, TrashIcon } from "./icons-more";
import { Dropdown, MenuDivider, MenuItem } from "./menu-kit";
import { chatActions, type Chat, type Project } from "./store";

export function chatToMarkdown(chat: Chat) {
  return `# ${chat.title}\n\n${chat.messages.map(messageToMarkdown).join("\n\n---\n\n")}\n`;
}

function ShareRow({ icon, title, hint, onClick }: { icon: React.ReactNode; title: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-accent-soft"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-rule text-graphite">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[14.5px] text-ink">{title}</span>
        <span className="block text-[12.5px] leading-snug text-graphite">{hint}</span>
      </span>
    </button>
  );
}

type Props = {
  chat: Chat | null;
  projects: Project[];
  /** Hidden on desktop while the sidebar is open. */
  sidebarButtonClass: string;
  onOpenSidebar: () => void;
  onDelete: () => void;
};

export function ChatHeader({ chat, projects, sidebarButtonClass, onOpenSidebar, onDelete }: Props) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const [moving, setMoving] = useState(false);
  const [copied, setCopied] = useState(false);

  const startRename = () => {
    if (!chat) return;
    setDraft(chat.title);
    setRenaming(true);
  };

  const commitRename = () => {
    const title = draft.trim();
    if (chat && title && title !== chat.title) chatActions.patch(chat.id, { title });
    setRenaming(false);
  };

  const download = () => {
    if (!chat) return;
    const blob = new Blob([chatToMarkdown(chat)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${chat.title.replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "chat"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyChat = async () => {
    if (!chat) return;
    try {
      await navigator.clipboard.writeText(chatToMarkdown(chat));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Clipboard can be blocked; nothing to do. */
    }
  };

  const iconBtn =
    "grid size-10 place-items-center rounded-xl border border-rule text-body transition-colors hover:border-ink/40 hover:text-ink aria-expanded:border-ink/40 aria-expanded:text-ink";

  return (
    <header className="relative z-10 flex h-16 shrink-0 items-center gap-2 px-3 sm:px-4">
      <button
        type="button"
        aria-label="Open sidebar"
        onClick={onOpenSidebar}
        className={`grid size-9 place-items-center rounded-lg text-graphite transition-colors hover:bg-ink/5 hover:text-ink ${sidebarButtonClass}`}
      >
        <SidebarIcon />
      </button>

      {chat &&
        (renaming ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitRename();
            }}
            className="min-w-0 flex-1"
          >
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === "Escape") setRenaming(false);
              }}
              maxLength={80}
              aria-label="Chat name"
              className="h-10 w-full max-w-sm rounded-xl border border-ink/30 bg-paper px-3 text-[15px] text-ink outline-none"
            />
          </form>
        ) : (
          <h1 className="min-w-0 flex-1 truncate text-[15px] text-ink">
            {chat.pinned && <PinIcon className="mr-1.5 inline size-3.5 -translate-y-px text-graphite" />}
            {chat.title}
          </h1>
        ))}

      {chat && (
        <div className="ml-auto flex items-center gap-2">
          <Dropdown
            label="Chat options"
            align="right"
            className="w-60"
            trigger={({ open, toggle }) => (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="Chat options"
                onClick={() => {
                  setMoving(false);
                  toggle();
                }}
                className={iconBtn}
              >
                <DotsIcon />
              </button>
            )}
          >
            {(close) =>
              moving ? (
                <>
                  <MenuItem icon={<ChevronRightIcon className="size-3.5 rotate-180" />} onClick={() => setMoving(false)}>
                    Move to project
                  </MenuItem>
                  <MenuDivider />
                  <MenuItem
                    onClick={() => {
                      chatActions.patch(chat.id, { projectId: null });
                      close();
                    }}
                    trailing={chat.projectId === null ? <CheckIcon /> : undefined}
                  >
                    No project
                  </MenuItem>
                  {projects.map((p) => (
                    <MenuItem
                      key={p.id}
                      icon={<FolderIcon />}
                      onClick={() => {
                        chatActions.patch(chat.id, { projectId: p.id });
                        close();
                      }}
                      trailing={chat.projectId === p.id ? <CheckIcon /> : undefined}
                    >
                      {p.name}
                    </MenuItem>
                  ))}
                </>
              ) : (
                <>
                  <MenuItem
                    icon={<PinIcon />}
                    onClick={() => {
                      chatActions.patch(chat.id, { pinned: !chat.pinned });
                      close();
                    }}
                  >
                    {chat.pinned ? "Unpin" : "Pin"}
                  </MenuItem>
                  <MenuItem
                    icon={<EditIcon />}
                    onClick={() => {
                      close();
                      startRename();
                    }}
                  >
                    Rename
                  </MenuItem>
                  <MenuItem icon={<FolderIcon />} onClick={() => setMoving(true)} trailing={<ChevronRightIcon className="size-3.5 text-faint" />}>
                    Move to project
                  </MenuItem>
                  <MenuDivider />
                  <MenuItem
                    icon={<TrashIcon />}
                    danger
                    onClick={() => {
                      close();
                      onDelete();
                    }}
                  >
                    Delete chat
                  </MenuItem>
                </>
              )
            }
          </Dropdown>

          <Dropdown
            label="Share"
            align="right"
            className="w-[300px]"
            trigger={({ open, toggle }) => (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={toggle}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-solid px-4 text-[14.5px] text-on-solid transition-opacity hover:opacity-90"
              >
                <ShareIcon />
                Share
              </button>
            )}
          >
            {(close) => (
              <>
                <p className="px-3 pb-1 pt-2 text-[13px] text-graphite">Share this conversation</p>
                <ShareRow
                  icon={copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
                  title={copied ? "Copied to clipboard" : "Copy as text"}
                  hint="Paste it into notes, email or chat"
                  onClick={copyChat}
                />
                <ShareRow
                  icon={<ShareIcon className="size-4" />}
                  title="Download Markdown"
                  hint="Saves a .md file with sources"
                  onClick={() => {
                    download();
                    close();
                  }}
                />
              </>
            )}
          </Dropdown>
        </div>
      )}
    </header>
  );
}
