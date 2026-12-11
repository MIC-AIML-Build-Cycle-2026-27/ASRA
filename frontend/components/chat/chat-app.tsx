"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AsciiOcean } from "./ascii-ocean";
import { ChatHeader } from "./chat-header";
import { CommandPalette } from "./command-palette";
import { Composer } from "./composer";
import { STEPS, sampleAnswer, type DepthId, type Message, type ModeId } from "./data";
import { Dialog } from "./menu-kit";
import { MessageList } from "./messages";
import { RotatingHeadline } from "./rotating-headline";
import { SettingsDialog, type SettingsTab } from "./settings-dialog";
import { Rail, Sidebar } from "./sidebar";
import { chatActions, newId, useChatState } from "./store";

const dialogButton =
  "inline-flex h-10 items-center justify-center rounded-lg px-4 text-[15px] transition-colors";

type Job = { chatId: string; timers: ReturnType<typeof setTimeout>[] };

export function ChatApp() {
  const { chats, projects } = useChatState();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ModeId>("literature");
  const [depth, setDepth] = useState<DepthId>("standard");
  const [files, setFiles] = useState<string[]>([]);
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [palette, setPalette] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "clear" | null>(null);
  const [settings, setSettings] = useState<SettingsTab | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const jobs = useRef(new Map<string, Job>());

  const chat = chats.find((c) => c.id === activeId) ?? null;
  const messages = useMemo(() => chat?.messages ?? [], [chat]);
  const started = chat !== null;
  const busy = messages.some((m) => m.role === "assistant" && m.status === "working");

  const stopJob = useCallback((replyId: string) => {
    const job = jobs.current.get(replyId);
    if (!job) return;
    job.timers.forEach(clearTimeout);
    jobs.current.delete(replyId);
    chatActions.patchMessage(job.chatId, replyId, (m) =>
      m.role === "assistant" && m.status === "working" ? { ...m, status: "stopped" } : m,
    );
  }, []);

  // Leaving the page should not leave a reply stuck in "working".
  useEffect(() => {
    const running = jobs.current;
    return () => {
      [...running.keys()].forEach(stopJob);
    };
  }, [stopJob]);

  // Keep the newest content in view.
  const lastLength = messages.at(-1)?.role === "assistant" ? (messages.at(-1) as Extract<Message, { role: "assistant" }>).text.join("").length : 0;
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, lastLength, activeId]);

  // Ctrl/Cmd+K opens search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** Plays a canned reply with progress steps and streaming text. No network calls. */
  const runReply = useCallback((chatId: string, replyId: string, question: string, replyMode: ModeId) => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    jobs.current.set(replyId, { chatId, timers });
    const patch = (fn: (m: Extract<Message, { role: "assistant" }>) => Extract<Message, { role: "assistant" }>) =>
      chatActions.patchMessage(chatId, replyId, (m) => (m.role === "assistant" ? fn(m) : m));

    patch((m) => ({ ...m, status: "working", step: 0, text: [], sources: [], feedback: null }));
    [1, 2].forEach((i) => timers.push(setTimeout(() => patch((m) => ({ ...m, step: i })), i * 900)));

    timers.push(
      setTimeout(() => {
        const { text, sources } = sampleAnswer(question, replyMode);
        const full = text.join("\n\n");
        let n = 0;
        patch((m) => ({ ...m, step: 3, sources }));
        const tick = () => {
          n = Math.min(full.length, n + 4);
          patch((m) => ({ ...m, text: full.slice(0, n).split("\n\n") }));
          if (n >= full.length) {
            patch((m) => ({ ...m, status: "done", step: STEPS.length }));
            jobs.current.delete(replyId);
          } else {
            timers.push(setTimeout(tick, 18));
          }
        };
        tick();
      }, 3 * 900),
    );
  }, []);

  const newChat = useCallback(() => {
    setActiveId(null);
    setInput("");
    setFiles([]);
    setDrawer(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const pickMode = useCallback((id: ModeId) => {
    setMode(id);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const openChat = useCallback((id: string) => {
    setActiveId(id);
    setDrawer(false);
  }, []);

  const send = useCallback(() => {
    const text = input.trim();
    if (!text || busy) return;
    let chatId = chat?.id;
    if (!chatId) {
      chatId = newId("c");
      chatActions.create({
        id: chatId,
        title: text.length > 48 ? `${text.slice(0, 45)}...` : text,
        projectId: null,
        pinned: false,
        messages: [],
      });
    }
    const replyId = newId("m");
    chatActions.addMessages(chatId, [
      { id: newId("m"), role: "user", text, files },
      { id: replyId, role: "assistant", status: "working", step: 0, text: [], sources: [], feedback: null },
    ]);
    setActiveId(chatId);
    setInput("");
    setFiles([]);
    runReply(chatId, replyId, text, mode);
  }, [input, busy, chat, files, mode, runReply]);

  const stop = useCallback(() => {
    messages.forEach((m) => m.role === "assistant" && m.status === "working" && stopJob(m.id));
  }, [messages, stopJob]);

  const regenerate = useCallback(
    (replyId: string) => {
      if (!chat) return;
      const i = chat.messages.findIndex((m) => m.id === replyId);
      const question = chat.messages[i - 1];
      if (i < 1 || question.role !== "user" || busy) return;
      runReply(chat.id, replyId, question.text, mode);
    },
    [chat, busy, mode, runReply],
  );

  const paletteActions = useMemo(
    () => ({ chats, newChat, setMode: pickMode, openChat }),
    [chats, newChat, pickMode, openChat],
  );

  const sidebar = (
    <Sidebar
      chats={chats}
      projects={projects}
      activeId={activeId}
      onNew={newChat}
      onSearch={() => setPalette(true)}
      onSelect={openChat}
      onSettings={(tab = "account") => setSettings(tab)}
      onClose={() => {
        setDrawer(false);
        setCollapsed(true);
      }}
    />
  );

  const composer = (
    <Composer
      value={input}
      onChange={setInput}
      onSend={send}
      onStop={stop}
      busy={busy}
      mode={mode}
      onMode={setMode}
      depth={depth}
      onDepth={setDepth}
      files={files}
      onFiles={setFiles}
      textareaRef={textareaRef}
      followUp={started}
    />
  );

  const caption = (
    <p className="mt-3 text-center text-[12.5px] text-faint">
      Replies are samples until ASRA is connected to its backend.
    </p>
  );

  return (
    <div className="fixed inset-0 flex bg-mist">
      {/* Desktop sidebar. It shrinks to an icon rail instead of disappearing. */}
      <aside
        aria-label="Sidebar"
        className={`relative z-20 hidden shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.7,0,0.2,1)] lg:block ${
          collapsed ? "w-[68px]" : "w-[280px]"
        }`}
      >
        <div
          inert={collapsed}
          className={`absolute inset-y-0 left-0 w-[280px] overflow-hidden transition-opacity duration-200 ${
            collapsed ? "pointer-events-none opacity-0" : "opacity-100 delay-100"
          }`}
        >
          {sidebar}
        </div>
        <div
          inert={!collapsed}
          className={`absolute inset-y-0 left-0 w-[68px] transition-opacity duration-200 ${
            collapsed ? "opacity-100 delay-100" : "pointer-events-none opacity-0"
          }`}
        >
          <Rail
            onNew={newChat}
            onSearch={() => setPalette(true)}
            onSettings={(tab = "account") => setSettings(tab)}
            onExpand={() => setCollapsed(false)}
          />
        </div>
      </aside>

      {/* Mobile drawer */}
      <div className={`fixed inset-0 z-40 lg:hidden ${drawer ? "" : "pointer-events-none"}`} aria-hidden={!drawer}>
        <div
          onClick={() => setDrawer(false)}
          className={`absolute inset-0 bg-black/30 transition-opacity duration-300 ${drawer ? "opacity-100" : "opacity-0"}`}
        />
        <div
          inert={!drawer}
          className={`absolute inset-y-0 left-0 w-[290px] max-w-[85vw] bg-mist shadow-xl transition-transform duration-300 ease-[cubic-bezier(0.7,0,0.2,1)] ${
            drawer ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebar}
        </div>
      </div>

      <main className="relative m-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-3xl border border-rule bg-paper lg:ml-0">
        <ChatHeader
          chat={chat}
          projects={projects}
          sidebarButtonClass="lg:hidden"
          onOpenSidebar={() => setDrawer(true)}
          onDelete={() => setConfirm("delete")}
        />

        {started ? (
          <>
            <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
              <MessageList
                messages={messages}
                onRegenerate={regenerate}
                onFeedback={(id, value) =>
                  chatActions.patchMessage(chat.id, id, (m) => (m.role === "assistant" ? { ...m, feedback: value } : m))
                }
                onDelete={(id) => chatActions.removeMessage(chat.id, id)}
              />
            </div>
            <div className="mx-auto w-full max-w-[760px] px-4 pb-3 pt-2">
              {composer}
              {caption}
            </div>
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="relative flex min-h-full flex-col items-center justify-center px-4 pb-16 pt-6">
              <AsciiOcean avoidRef={contentRef} />
              <div ref={contentRef} className="rise relative w-full max-w-[680px] shrink-0">
                {/* Soft mist, so the text sits on calm paper instead of the grid. */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute -inset-x-24 -inset-y-20 -z-10 bg-[radial-gradient(closest-side,var(--paper)_55%,transparent)] opacity-95"
                />
                <h2 className="sr-only">What would you like to research?</h2>
                <RotatingHeadline />
                <p className="mx-auto mt-4 max-w-md text-center text-[15px] leading-relaxed text-graphite">
                  Dive into the papers. Every claim links back to its source.
                </p>
                <div className="mt-7">{composer}</div>
                {caption}
              </div>
            </div>
          </div>
        )}
      </main>

      {palette && <CommandPalette actions={paletteActions} onClose={() => setPalette(false)} />}

      {confirm === "delete" && chat && (
        <Dialog
          title="Delete this chat?"
          onClose={() => setConfirm(null)}
          footer={
            <>
              <button type="button" onClick={() => setConfirm(null)} className={`${dialogButton} border border-rule text-ink hover:border-ink/40`}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  [...jobs.current.entries()].forEach(([id, j]) => j.chatId === chat.id && stopJob(id));
                  chatActions.remove(chat.id);
                  setActiveId(null);
                  setConfirm(null);
                }}
                className={`${dialogButton} bg-danger text-white hover:opacity-90`}
              >
                Delete chat
              </button>
            </>
          }
        >
          “{chat.title}” and its replies will be removed from this device. This cannot be undone.
        </Dialog>
      )}

      {confirm === "clear" && (
        <Dialog
          title="Clear chats on this device?"
          onClose={() => setConfirm(null)}
          footer={
            <>
              <button type="button" onClick={() => setConfirm(null)} className={`${dialogButton} border border-rule text-ink hover:border-ink/40`}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  [...jobs.current.keys()].forEach(stopJob);
                  chatActions.reset();
                  setActiveId(null);
                  setConfirm(null);
                }}
                className={`${dialogButton} bg-danger text-white hover:opacity-90`}
              >
                Clear chats
              </button>
            </>
          }
        >
          All {chats.length} saved {chats.length === 1 ? "chat" : "chats"} will be removed from this browser. This cannot be
          undone.
        </Dialog>
      )}

      {settings && (
        <SettingsDialog
          initialTab={settings}
          chatCount={chats.length}
          onClose={() => setSettings(null)}
          onClearChats={() => {
            setSettings(null);
            setConfirm("clear");
          }}
        />
      )}
    </div>
  );
}
