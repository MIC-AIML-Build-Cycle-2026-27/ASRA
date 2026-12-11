"use client";

import { useSyncExternalStore } from "react";

/**
 * The signed-in person, kept on this device until the backend has accounts.
 * Same shape as a real profile, so swapping in an API later is one file.
 */

export type Profile = { name: string; email: string };

const KEY = "asra.profile";
const DEFAULT: Profile = { name: "Prodhosh V.S", email: "" };

let profile: Profile = DEFAULT;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<Profile>;
    profile = { name: String(parsed.name ?? DEFAULT.name), email: String(parsed.email ?? "") };
  } catch {
    /* Storage can be blocked or corrupt: keep the default. */
  }
}

export function saveProfile(next: Profile) {
  load();
  profile = { name: next.name.trim() || DEFAULT.name, email: next.email.trim() };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* Not saved, still shown for this visit. */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useProfile() {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return profile;
    },
    () => DEFAULT,
  );
}

export function initialsOf(name: string) {
  const parts = name.replace(/[^\p{L}\p{N}\s.]/gu, "").split(/[\s.]+/).filter(Boolean);
  const letters = (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2)).toUpperCase();
  return letters || "?";
}
