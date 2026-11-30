/** Aria mark: a geometric lowercase "a" (bowl and stem). Uses currentColor. */
export function AriaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="12 16 44 44" className={className} aria-hidden fill="currentColor">
      <path
        fillRule="evenodd"
        d="M33 17.3a19.5 20 0 1 0 0 40a19.5 20 0 1 0 0-40Zm1 7.3a12.5 12.7 0 1 0 0 25.4a12.5 12.7 0 1 0 0-25.4Z"
      />
      <rect x="46.8" y="17.6" width="7.4" height="39.4" />
    </svg>
  );
}
