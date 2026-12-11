"use client";

import { useSyncExternalStore } from "react";

/**
 * Theme preference: light, dark, or follow the system. Only the chat is
 * themed for now: the resolved theme is written to the chat wrapper
 * ([data-chat-theme]) as data-theme, which the CSS tokens key off. The inline
 * script in app/chat/layout.tsx sets it before first paint.
 */

export type ThemePref = "light" | "dark" | "system";

const KEY = "asra.theme";
let pref: ThemePref = "system";
let loaded = false;
const listeners = new Set<() => void>();

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

function apply() {
  const dark = pref === "dark" || (pref === "system" && systemDark());
  document.querySelectorAll<HTMLElement>("[data-chat-theme]").forEach((el) => {
    el.dataset.theme = dark ? "dark" : "light";
  });
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark" || saved === "system") pref = saved;
  } catch {
    /* Storage can be blocked: keep following the system. */
  }
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (pref === "system") apply();
  });
}

export function setTheme(next: ThemePref) {
  load();
  pref = next;
  try {
    window.localStorage.setItem(KEY, next);
  } catch {
    /* Not saved, still applied for this visit. */
  }
  apply();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return pref;
    },
    () => "system" as ThemePref,
  );
}
