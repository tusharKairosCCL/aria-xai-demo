import type { Teammate } from "@/lib/aria-data";
import { cn } from "@/lib/utils";

/** Portrait for named agents; initials on a tinted tile for the rest. */
export function AgentAvatar({
  t,
  size = 36,
  className,
}: {
  t: Teammate;
  size?: number;
  className?: string;
}) {
  const initials = t.name
    .replace(" Teammate", "")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  return t.avatar ? (
    <img
      src={t.avatar}
      alt=""
      width={size}
      height={size}
      className={cn("shrink-0 rounded-lg object-cover ring-1 ring-border", className)}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-lg bg-accent font-semibold text-primary ring-1 ring-border",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  );
}
