import { cn } from "@/lib/utils";

/** AudienceLens mark: a lens ring framing three ascending audience bars. Original artwork. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <circle
        cx="15"
        cy="15"
        r="8.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        className="text-primary-foreground"
      />
      <rect x="10.6" y="15.5" width="2.4" height="4" rx="1" className="fill-primary-foreground" />
      <rect x="13.8" y="13" width="2.4" height="6.5" rx="1" className="fill-primary-foreground" />
      <rect x="17" y="10.5" width="2.4" height="9" rx="1" className="fill-primary-foreground" />
      <path
        d="M21.4 21.4 L26 26"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        className="text-primary-foreground"
      />
    </svg>
  );
}

export function Wordmark({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && (
        <span className="text-[15px] font-semibold tracking-tight">
          Audience<span className="text-primary">Lens</span>
        </span>
      )}
    </span>
  );
}
