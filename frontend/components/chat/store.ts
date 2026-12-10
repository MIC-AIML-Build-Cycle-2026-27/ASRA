"use client";

import { useSyncExternalStore } from "react";
import { STEPS, type Message } from "./data";

/**
 * Chats and projects live in localStorage for now. The store is a tiny
 * external store so React can read it with useSyncExternalStore: the server
 * render sees the seed, the browser then switches to what was saved.
 * Swap the load/save functions for API calls when the backend exists.
 */

export type Project = { id: string; name: string };

export type Chat = {
  id: string;
  title: string;
  projectId: string | null;
  pinned: boolean;
  updatedAt: number;
  messages: Message[];
};

export type ChatState = { projects: Project[]; chats: Chat[] };

const KEY = "asra.chat.v2";

const WELCOME: Chat = {
  id: "welcome",
  title: "Getting started with ASRA",
  projectId: "default",
  pinned: false,
  updatedAt: 0,
  messages: [
    { id: "w1", role: "user", text: "What can ASRA do for my research?", files: [] },
    {
      id: "w2",
      role: "assistant",
      status: "done",
      step: STEPS.length,
      feedback: null,
      text: [
        "ASRA helps you go from a question to a result you can check. Pick a task under the message box and ask in plain language.",
        "It can map the literature on a topic [1], point out questions the field has not answered yet [2], test a hypothesis in a sandbox, and draft a report where each claim links back to its source.",
        "Attach papers with the paperclip if you want ASRA to work from your own reading list. Use Ctrl K to jump between chats and tasks.",
      ],
      sources: [
        { id: 1, title: "Literature mapping", meta: "How ASRA finds and ranks papers" },
        { id: 2, title: "Open gaps", meta: "How ASRA spots unanswered questions" },
      ],
    },
  ],
};

const SOURCES_CHAT: Chat = {
  id: "sources",
  title: "How do I check a claim?",
  projectId: null,
  pinned: false,
  updatedAt: -1,
  messages: [
    { id: "s1", role: "user", text: "How do I check where a claim comes from?", files: [] },
    {
      id: "s2",
      role: "assistant",
      status: "done",
      step: STEPS.length,
      feedback: null,
      text: [
        "Each claim in an answer carries a small numbered marker. Select it and the matching source card is highlighted below the answer [1].",
        "The card shows the title and where it was published. Once ASRA is connected to its backend, it will also open the exact passage the claim was taken from [2].",
      ],
      sources: [
        { id: 1, title: "Numbered citations", meta: "How markers work" },
        { id: 2, title: "Source passages", meta: "Coming with the backend" },
      ],
    },
  ],
};

const SEED: ChatState = {
  projects: [{ id: "default", name: "My research" }],
  chats: [WELCOME, SOURCES_CHAT],
};

let state: ChatState = SEED;
let loaded = false;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as ChatState;
    if (!Array.isArray(parsed.chats) || !Array.isArray(parsed.projects)) return;
    // A reply that was still running when the page closed cannot finish.
    state = {
      projects: parsed.projects,
      chats: parsed.chats.map((c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.role === "assistant" && m.status === "working" ? { ...m, status: "stopped" as const } : m,
        ),
      })),
    };
  } catch {
    /* Storage can be blocked or corrupt: fall back to the seed. */
  }
}

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* Quota or private mode: the chat still works for this session. */
    }
  }, 250);
}

function set(next: ChatState) {
  state = next;
  listeners.forEach((l) => l());
  persist();
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  // The first subscription is where the saved state becomes visible.
  listener();
  return () => listeners.delete(listener);
}

const getSnapshot = () => {
  load();
  return state;
};
const getServerSnapshot = () => SEED;

export function useChatState() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

let seq = 0;
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

export const chatActions = {
  create(chat: Omit<Chat, "updatedAt">) {
    set({ ...state, chats: [{ ...chat, updatedAt: Date.now() }, ...state.chats] });
  },
  patch(id: string, patch: Partial<Chat>) {
    set({
      ...state,
      chats: state.chats.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c)),
    });
  },
  patchMessage(chatId: string, messageId: string, fn: (m: Message) => Message) {
    set({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? fn(m) : m)) } : c,
      ),
    });
  },
  addMessages(chatId: string, messages: Message[]) {
    set({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, updatedAt: Date.now(), messages: [...c.messages, ...messages] } : c,
      ),
    });
  },
  removeMessage(chatId: string, messageId: string) {
    set({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, messages: c.messages.filter((m) => m.id !== messageId) } : c,
      ),
    });
  },
  remove(id: string) {
    set({ ...state, chats: state.chats.filter((c) => c.id !== id) });
  },
  addProject(name: string) {
    const project = { id: newId("p"), name };
    set({ ...state, projects: [...state.projects, project] });
    return project.id;
  },
  reset() {
    set({ projects: SEED.projects, chats: [] });
  },
};
