import {
  BadgeCheck,
  Bot,
  Code2,
  FileStack,
  Landmark,
  RadioTower,
  Receipt,
  Scale,
  ShoppingBag,
  Stamp,
  type LucideIcon,
} from "lucide-react";
import type { Teammate } from "@/lib/aria-data";
import { cn } from "@/lib/utils";

/** One icon and colour per agent, so each is recognisable at a glance in both themes. */
const MARKS: Record<string, { icon: LucideIcon; tone: string }> = {
  eva: {
    icon: BadgeCheck,
    tone: "bg-teal-100 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300",
  },
  ari: {
    icon: Stamp,
    tone: "bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  },
  cody: { icon: Code2, tone: "bg-sky-100 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300" },
  clara: {
    icon: FileStack,
    tone: "bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
  },
  remy: {
    icon: Landmark,
    tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
  },
  victor: { icon: Scale, tone: "bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300" },
  "tm-sales": {
    icon: ShoppingBag,
    tone: "bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300",
  },
  "tm-billing": {
    icon: Receipt,
    tone: "bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300",
  },
  "tm-fault": {
    icon: RadioTower,
    tone: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-400/15 dark:text-fuchsia-300",
  },
};

export function AgentAvatar({
  t,
  size = 36,
  className,
}: {
  t: Teammate;
  size?: number;
  className?: string;
}) {
  const m = MARKS[t.id] ?? { icon: Bot, tone: "bg-accent text-primary" };
  const Icon = m.icon;
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-lg", m.tone, className)}
      style={{ width: size, height: size }}
    >
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.9} />
    </span>
  );
}
