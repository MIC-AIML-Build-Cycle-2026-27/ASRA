type IconProps = { className?: string };

const base = {
  "aria-hidden": true,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function PinIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="m12.5 3.5 4 4-1.8.6-2.4 2.4.3 3.1-1.1 1.1-2.7-2.7-4.1 4.1M8.4 6.1l1.1-1.1 3.1.3 2.4-2.4" />
    </svg>
  );
}

export function TrashIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4 6h12M8 6V4.5A1 1 0 0 1 9 3.5h2a1 1 0 0 1 1 1V6M5.5 6l.7 9a1.5 1.5 0 0 0 1.5 1.4h4.6a1.5 1.5 0 0 0 1.5-1.4l.7-9M8.5 9.5v4M11.5 9.5v4" />
    </svg>
  );
}

export function ShareIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M10 12.5V3.5M6.5 7 10 3.5 13.5 7M4 11v4a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 16 15v-4" />
    </svg>
  );
}

export function DotsIcon({ className = "size-4" }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} fill="currentColor">
      <circle cx="4.5" cy="10" r="1.4" />
      <circle cx="10" cy="10" r="1.4" />
      <circle cx="15.5" cy="10" r="1.4" />
    </svg>
  );
}

export function DotsVerticalIcon({ className = "size-4" }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} fill="currentColor">
      <circle cx="10" cy="4.5" r="1.4" />
      <circle cx="10" cy="10" r="1.4" />
      <circle cx="10" cy="15.5" r="1.4" />
    </svg>
  );
}

const thumb =
  "M7 9v7H4.5A1 1 0 0 1 3.5 15V10a1 1 0 0 1 1-1zM7 9l3-5.5a1.8 1.8 0 0 1 1.8 2V8h3.3a1.5 1.5 0 0 1 1.5 1.8l-1 4.8A2 2 0 0 1 13.7 16.5H7";

export function ThumbUpIcon({ className = "size-4", filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base} className={className} fill={filled ? "currentColor" : "none"}>
      <path d={thumb} />
    </svg>
  );
}

export function ThumbDownIcon({ className = "size-4", filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base} className={`${className} rotate-180`} fill={filled ? "currentColor" : "none"}>
      <path d={thumb} />
    </svg>
  );
}

export function RefreshIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3h-3" />
    </svg>
  );
}

export function KeyboardIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="2.5" y="5" width="15" height="10" rx="2" />
      <path d="M6 8.5h.01M9 8.5h.01M12 8.5h.01M15 8.5h.01M6.5 12h7" />
    </svg>
  );
}

export function UserIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="10" cy="7" r="3" />
      <path d="M4 16.5c.6-3 3-4.5 6-4.5s5.4 1.5 6 4.5" />
    </svg>
  );
}

export function HelpIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="10" cy="10" r="7" />
      <path d="M8 8a2 2 0 1 1 3 1.7c-.7.4-1 .9-1 1.6M10 13.8h.01" />
    </svg>
  );
}

export function ChevronRightIcon({ className = "size-3.5" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="m8 5 5 5-5 5" />
    </svg>
  );
}

export function FolderPlusIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h3l1.5 1.8h6.5A1.5 1.5 0 0 1 17 8.3v5.2a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 13.5zM10 9.5v3.5M8.2 11.2h3.6" />
    </svg>
  );
}

export function SunIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="10" cy="10" r="3.2" />
      <path d="M10 2.8v1.6M10 15.6v1.6M2.8 10h1.6M15.6 10h1.6M4.9 4.9l1.1 1.1M14 14l1.1 1.1M4.9 15.1 6 14M14 6l1.1-1.1" />
    </svg>
  );
}

export function MoonIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M16.5 11.6A6.6 6.6 0 0 1 8.4 3.5a6.6 6.6 0 1 0 8.1 8.1z" />
    </svg>
  );
}

export function MonitorIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="2.5" y="3.5" width="15" height="10" rx="2" />
      <path d="M7 16.5h6M10 13.5v3" />
    </svg>
  );
}

export function SettingsIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M3.5 6h8M15 6h1.5M3.5 14h1.5M8.5 14h8" />
      <circle cx="13" cy="6" r="1.8" />
      <circle cx="6.8" cy="14" r="1.8" />
    </svg>
  );
}

export function MicIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="7.5" y="2.5" width="5" height="9" rx="2.5" />
      <path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5" />
    </svg>
  );
}
