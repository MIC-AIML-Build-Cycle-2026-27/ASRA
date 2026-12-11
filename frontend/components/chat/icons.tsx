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

export function PlusIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M10 4v12M4 10h12" />
    </svg>
  );
}

export function EditIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16h9a1.5 1.5 0 0 0 1.5-1.5V11" />
      <path d="M14.2 3.8a1.6 1.6 0 0 1 2.3 2.3L10 12.6 7 13l.4-3z" />
    </svg>
  );
}

export function SearchIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="9" cy="9" r="5" />
      <path d="m13 13 3.5 3.5" />
    </svg>
  );
}

export function SidebarIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="3" y="4" width="14" height="12" rx="2.5" />
      <path d="M8 4v12" />
    </svg>
  );
}

export function FolderIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h3l1.5 1.8h6.5A1.5 1.5 0 0 1 17 8.3v5.2a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 13.5z" />
    </svg>
  );
}

export function PaperclipIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="m16 9.5-6 6a3.5 3.5 0 0 1-5-5l6.3-6.3a2.3 2.3 0 0 1 3.3 3.3L8.2 13.8a1.2 1.2 0 0 1-1.7-1.7L12 6.6" />
    </svg>
  );
}

export function ArrowUpIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className} strokeWidth={1.8}>
      <path d="M10 16V4M5 8.5 10 4l5 4.5" />
    </svg>
  );
}

export function ChevronDownIcon({ className = "size-3.5" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="m5 8 5 5 5-5" />
    </svg>
  );
}

export function CheckIcon({ className = "size-3.5" }: IconProps) {
  return (
    <svg {...base} className={className} strokeWidth={1.8}>
      <path d="m4.5 10.5 3.5 3.5 7.5-8" />
    </svg>
  );
}

export function CloseIcon({ className = "size-3.5" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="m5 5 10 10M15 5 5 15" />
    </svg>
  );
}

export function BookIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4 4.8A1.8 1.8 0 0 1 5.8 3H16v12H5.8A1.8 1.8 0 0 0 4 16.8z" />
      <path d="M4 16.8A1.8 1.8 0 0 0 5.8 18.5H16V15" />
    </svg>
  );
}

export function GapIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="5" cy="10" r="1.8" />
      <circle cx="15" cy="10" r="1.8" />
      <path d="M7 10h1.2M11.8 10H13" strokeDasharray="0.5 2.2" />
    </svg>
  );
}

export function FlaskIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M8 3.5h4M8.7 3.5v4.8L4.6 15a1.4 1.4 0 0 0 1.2 2.1h8.4a1.4 1.4 0 0 0 1.2-2.1l-4.1-6.7V3.5" />
      <path d="M6.6 12.5h6.8" />
    </svg>
  );
}

export function ReportIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M5.5 3h6L15.5 7v8.5a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 15.5v-11A1.5 1.5 0 0 1 5.5 3z" />
      <path d="M11 3v4.5h4.5M7 11.5h6M7 14h4" />
    </svg>
  );
}

export function CopyIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="7" y="7" width="9" height="9" rx="2" />
      <path d="M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7" />
    </svg>
  );
}

export function StopIcon({ className = "size-4" }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} fill="currentColor">
      <rect x="5.5" y="5.5" width="9" height="9" rx="2" />
    </svg>
  );
}

export function LogoutIcon({ className = "size-4" }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M8 4H5.5A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8M12 6.5 15.5 10 12 13.5M15.5 10H8" />
    </svg>
  );
}
