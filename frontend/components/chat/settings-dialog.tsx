"use client";

import { useEffect, useId, useRef, useState } from "react";
import { initialsOf, saveProfile, useProfile } from "@/components/profile";
import { setTheme, useTheme, type ThemePref } from "@/components/theme";
import { CheckIcon, CloseIcon } from "./icons";
import { KeyboardIcon, MonitorIcon, MoonIcon, SunIcon, TrashIcon, UserIcon } from "./icons-more";

export type SettingsTab = "account" | "appearance" | "shortcuts" | "data";

const TABS: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
  { id: "account", label: "Account", icon: <UserIcon /> },
  { id: "appearance", label: "Appearance", icon: <SunIcon /> },
  { id: "shortcuts", label: "Shortcuts", icon: <KeyboardIcon /> },
  { id: "data", label: "Data", icon: <TrashIcon /> },
];

const SHORTCUTS = [
  ["Search chats and tasks", "Ctrl K"],
  ["Send message", "Enter"],
  ["New line", "Shift Enter"],
  ["Close menus and dialogs", "Esc"],
];

const THEME_OPTIONS: { id: ThemePref; label: string; icon: React.ReactNode }[] = [
  { id: "light", label: "Light", icon: <SunIcon className="size-5" /> },
  { id: "dark", label: "Dark", icon: <MoonIcon className="size-5" /> },
  { id: "system", label: "System", icon: <MonitorIcon className="size-5" /> },
];

const field =
  "no-ring h-11 w-full rounded-xl border border-rule bg-paper px-3.5 text-[15px] text-ink outline-none transition-colors placeholder:text-faint focus:border-ink/50";

function AccountPanel() {
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [saved, setSaved] = useState(false);
  const nameId = useId();
  const emailId = useId();
  const dirty = name.trim() !== profile.name || email.trim() !== profile.email;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        saveProfile({ name, email });
        setSaved(true);
        setTimeout(() => setSaved(false), 1800);
      }}
      className="flex flex-col gap-5"
    >
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className="grid size-14 shrink-0 place-items-center rounded-full bg-solid text-[18px] text-on-solid"
        >
          {initialsOf(name)}
        </span>
        <p className="text-[14px] leading-relaxed text-graphite">
          Your initials come from your name. Photos and sign-in arrive with the backend.
        </p>
      </div>

      <div>
        <label htmlFor={nameId} className="mb-1.5 block text-[13.5px] text-graphite">
          Name
        </label>
        <input id={nameId} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={field} />
      </div>
      <div>
        <label htmlFor={emailId} className="mb-1.5 block text-[13.5px] text-graphite">
          Email
        </label>
        <input
          id={emailId}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@university.edu"
          className={field}
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={!dirty}
          className="inline-flex h-10 items-center rounded-xl bg-solid px-5 text-[14.5px] text-on-solid transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Save changes
        </button>
        {saved && (
          <span role="status" className="inline-flex items-center gap-1.5 text-[14px] text-graphite">
            <CheckIcon className="size-3.5 text-ink" /> Saved
          </span>
        )}
      </div>
      <p className="text-[13px] leading-relaxed text-faint">Stored on this device only, until accounts are connected.</p>
    </form>
  );
}

function AppearancePanel() {
  const pref = useTheme();
  return (
    <div>
      <h3 className="text-[14.5px] text-ink">Theme</h3>
      <p className="mt-1 text-[14px] text-graphite">System follows your device. This applies to the chat; the home and sign-in pages stay light.</p>
      <div role="radiogroup" aria-label="Theme" className="mt-4 grid grid-cols-3 gap-3">
        {THEME_OPTIONS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={pref === t.id}
            onClick={() => setTheme(t.id)}
            className="flex flex-col items-center gap-2.5 rounded-2xl border border-rule px-3 py-5 text-[14px] text-body transition-colors hover:border-ink/40 aria-checked:border-ink aria-checked:text-ink"
          >
            <span className="text-graphite">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ShortcutsPanel() {
  return (
    <dl className="divide-y divide-rule">
      {SHORTCUTS.map(([label, keys]) => (
        <div key={label} className="flex items-center justify-between py-3">
          <dt className="text-[14.5px] text-body">{label}</dt>
          <dd>
            <kbd className="rounded-md border border-rule px-2 py-0.5 text-[12.5px] text-graphite">{keys}</kbd>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function DataPanel({ chatCount, onClear }: { chatCount: number; onClear: () => void }) {
  return (
    <div>
      <h3 className="text-[14.5px] text-ink">Saved chats</h3>
      <p className="mt-1 max-w-sm text-[14px] leading-relaxed text-graphite">
        {chatCount} {chatCount === 1 ? "chat is" : "chats are"} stored in this browser. Clearing removes them for good.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="mt-4 inline-flex h-10 items-center rounded-xl border border-danger/40 px-4 text-[14.5px] text-danger transition-colors hover:bg-danger/5"
      >
        Clear chats on this device
      </button>
    </div>
  );
}

export function SettingsDialog({
  initialTab,
  chatCount,
  onClose,
  onClearChats,
}: {
  initialTab: SettingsTab;
  chatCount: number;
  onClose: () => void;
  onClearChats: () => void;
}) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Arrow keys move between tabs, as on any tab list.
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!next) return;
    e.preventDefault();
    const target = TABS[(i + next + TABS.length) % TABS.length];
    setTab(target.id);
    document.getElementById(`settings-tab-${target.id}`)?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/30 px-4 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className="pop flex h-[min(520px,90dvh)] w-full max-w-[680px] flex-col overflow-hidden rounded-3xl border border-rule bg-paper shadow-[0_30px_80px_-20px_rgba(0,0,0,0.4)] sm:flex-row"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-rule p-3 sm:w-[190px] sm:flex-col sm:items-stretch sm:justify-start sm:border-b-0 sm:border-r sm:p-4">
          <h2 className="hidden px-3 pb-3 pt-1 text-[18px] tracking-[-0.01em] text-ink sm:block">Settings</h2>
          <div
            role="tablist"
            aria-label="Settings"
            aria-orientation="vertical"
            onKeyDown={onTabKey}
            className="flex gap-1 overflow-x-auto sm:flex-col"
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`settings-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls="settings-panel"
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                className="flex h-10 shrink-0 items-center gap-2.5 rounded-xl px-3 text-[14.5px] text-body transition-colors hover:bg-ink/5 hover:text-ink aria-selected:bg-accent-soft aria-selected:text-ink"
              >
                <span className="text-graphite">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-lg text-graphite transition-colors hover:bg-ink/5 hover:text-ink sm:hidden"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>

        <div
          id="settings-panel"
          role="tabpanel"
          aria-labelledby={`settings-tab-${tab}`}
          ref={panelRef}
          className="relative min-h-0 flex-1 overflow-y-auto p-6 sm:p-8"
        >
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="absolute right-4 top-4 hidden size-9 place-items-center rounded-lg text-graphite transition-colors hover:bg-ink/5 hover:text-ink sm:grid"
          >
            <CloseIcon className="size-4" />
          </button>
          <h2 className="mb-5 text-[19px] tracking-[-0.01em] text-ink">{TABS.find((t) => t.id === tab)?.label}</h2>
          {tab === "account" && <AccountPanel />}
          {tab === "appearance" && <AppearancePanel />}
          {tab === "shortcuts" && <ShortcutsPanel />}
          {tab === "data" && <DataPanel chatCount={chatCount} onClear={onClearChats} />}
        </div>
      </div>
    </div>
  );
}
