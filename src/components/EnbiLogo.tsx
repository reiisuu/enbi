import { useId } from "react";

interface EnbiLogoProps {
  /** Height/width of the square icon mark in pixels (default: 40). */
  size?: number;
  /** Show the "Enbi" wordmark next to the icon (default: true). */
  showWordmark?: boolean;
  /** Extra classes for the root (e.g. responsive SVG sizing). */
  className?: string;
  /** Extra classes for the wordmark (e.g. `hidden sm:inline` for one DOM logo). */
  wordmarkClassName?: string;
}

/** Three-bar wallet stack mark synced to Enbi theme CSS variables. */
export default function EnbiLogo({
  size = 40,
  showWordmark = true,
  className = "",
  wordmarkClassName = "",
}: EnbiLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgGradId = `enbi-bg-${uid}`;
  const primaryGradId = `enbi-primary-${uid}`;
  const secondaryGradId = `enbi-secondary-${uid}`;

  const gapStyle = /\bgap-/.test(className) ? undefined : { gap: size * 0.3 };

  return (
    <div className={`inline-flex items-center select-none ${className}`} style={gapStyle}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden={showWordmark ? true : undefined}
        aria-label={showWordmark ? undefined : "Enbi"}
        className="shrink-0"
      >
        <defs>
          <linearGradient id={bgGradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--surface, #0c1612)" />
            <stop offset="100%" stopColor="var(--canvas, #060d0a)" />
          </linearGradient>
          <linearGradient id={primaryGradId} x1="14" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--primary, #34d399)" stopOpacity="0.85" />
            <stop offset="100%" stopColor="var(--primary, #10b981)" />
          </linearGradient>
          <linearGradient id={secondaryGradId} x1="14" y1="28" x2="42" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--wallet-savings, #f59e0b)" />
            <stop offset="100%" stopColor="var(--chart-savings, #fbbf24)" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill={`url(#${bgGradId})`}
          stroke="var(--line, #1f3229)"
          strokeWidth="2"
        />
        <rect x="15" y="16" width="28" height="7.5" rx="3.75" fill={`url(#${primaryGradId})`} />
        <circle cx="48.5" cy="19.75" r="3.75" fill="var(--primary, #34d399)" />
        <rect x="15" y="28.25" width="24" height="7.5" rx="3.75" fill={`url(#${secondaryGradId})`} />
        <rect x="15" y="40.5" width="18" height="7.5" rx="3.75" fill="var(--wallet-bank, #a78bfa)" />
      </svg>
      {showWordmark && (
        <span
          className={`font-extrabold tracking-tight text-ink ${wordmarkClassName}`}
          style={{ fontSize: size * 0.68, letterSpacing: "-0.035em", lineHeight: 1 }}
        >
          Enbi
          <span className="text-primary">.</span>
        </span>
      )}
    </div>
  );
}
