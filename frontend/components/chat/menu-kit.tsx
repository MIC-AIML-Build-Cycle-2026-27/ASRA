"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shared dropdown: closes on outside click and Escape. `children` gets a
 * `close` callback for items that act.
 */
export function Dropdown({
  trigger,
  children,
  align = "left",
  direction = "down",
  className = "w-60",
  label,
}: {
  trigger: (p: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  direction?: "up" | "down";
  className?: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector<HTMLElement>("[aria-haspopup]")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          role="menu"
          aria-label={label}
          className={`pop absolute z-30 rounded-2xl border border-rule bg-paper p-1.5 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.2)] ${className} ${
            align === "right" ? "right-0" : "left-0"
          } ${direction === "up" ? "bottom-full mb-2 origin-bottom" : "top-full mt-2 origin-top"}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onClick,
  danger = false,
  trailing,
  disabled = false,
  href,
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  trailing?: React.ReactNode;
  disabled?: boolean;
  href?: string;
}) {
  const cls = `flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[14.5px] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
    danger ? "text-danger hover:bg-danger/5" : "text-body hover:bg-accent-soft hover:text-ink"
  }`;
  const inner = (
    <>
      {icon && <span className={danger ? "" : "text-graphite"}>{icon}</span>}
      <span className="flex-1">{children}</span>
      {trailing}
    </>
  );
  if (href) {
    return (
      <a role="menuitem" href={href} target="_blank" rel="noreferrer" className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" role="menuitem" disabled={disabled} onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

export function MenuDivider() {
  return <hr className="my-1.5 border-rule" />;
}

/** Centered modal with a scrim. Escape and scrim click close it. */
export function Dialog({
  title,
  children,
  onClose,
  footer,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/25 px-4 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="pop w-full max-w-[440px] rounded-3xl border border-rule bg-paper p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.35)]"
      >
        <h2 className="text-[19px] font-normal tracking-[-0.01em] text-ink">{title}</h2>
        <div className="mt-3 text-[15px] leading-relaxed text-body">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}
