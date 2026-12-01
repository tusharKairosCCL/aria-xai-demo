import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Stage } from "@/lib/aria-data";
import { FlaskConical } from "lucide-react";

export function PageHeader({
  eyebrow,
  title,
  desc,
  actions,
  leading,
  accent,
}: {
  eyebrow?: string;
  title: string;
  desc?: string;
  actions?: ReactNode;
  /** Shown before the title block, e.g. an agent portrait. */
  leading?: ReactNode;
  /** Color for the eyebrow, e.g. an Aria Synapse subsystem color. */
  accent?: string | undefined;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-8 pb-2 pt-7">
      <div className="flex items-center gap-4">
        {leading}
        <div>
          {eyebrow && (
            <div
              className="text-xs font-semibold uppercase tracking-[0.12em] text-primary"
              style={accent ? { color: `color-mix(in oklab, ${accent} 78%, black)` } : undefined}
            >
              {eyebrow}
            </div>
          )}
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-foreground">{title}</h1>
          {desc && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{desc}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
  contentClassName,
  tone = "default",
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** "attention" marks the one card on a page that needs action now. */
  tone?: "default" | "attention";
}) {
  const attention = tone === "attention";
  return (
    <section
      className={cn(
        "card-shadow overflow-hidden rounded-xl border bg-card",
        attention && "border-t-[3px] border-t-attention",
        className,
      )}
    >
      {title && (
        <div
          className={cn(
            "flex items-center justify-between gap-2 border-b px-5 py-3.5",
            attention
              ? "bg-linear-to-r from-warning-soft via-warning-soft/40 to-card"
              : "bg-linear-to-b from-primary/[0.06] to-card",
          )}
        >
          <h2 className="flex items-center gap-2.5 text-[15px] font-semibold">
            {attention ? (
              <span className="relative grid h-2.5 w-2.5 place-items-center" aria-hidden>
                <span className="absolute h-full w-full animate-ping rounded-full bg-attention/40 motion-reduce:animate-none" />
                <span className="h-2.5 w-2.5 rounded-full bg-attention ring-4 ring-attention/20" />
              </span>
            ) : (
              <span
                className="h-4 w-1 rounded-full bg-linear-to-b from-primary to-primary/50"
                aria-hidden
              />
            )}
            {title}
          </h2>
          {action}
        </div>
      )}
      <div className={cn("p-5", contentClassName)}>{children}</div>
    </section>
  );
}

const stageTone: Record<Stage, string> = {
  Draft: "bg-muted text-muted-foreground",
  "In review": "bg-warning-soft text-warning",
  Approved: "bg-blue-soft text-primary",
  Staged: "bg-violet-soft text-violet",
  Canary: "bg-teal-soft text-teal",
  Production: "bg-teal text-primary-foreground",
};
export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        stageTone[stage],
      )}
    >
      {stage}
    </span>
  );
}

export function Pill({
  tone = "muted",
  children,
}: {
  tone?: "muted" | "blue" | "teal" | "violet" | "warn" | "danger";
  children: ReactNode;
}) {
  const t = {
    muted: "bg-muted text-muted-foreground",
    blue: "bg-blue-soft text-primary",
    teal: "bg-teal-soft text-teal",
    violet: "bg-violet-soft text-violet",
    warn: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-destructive",
  }[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        t,
      )}
    >
      {children}
    </span>
  );
}

export function RiskPill({ risk }: { risk: "Low" | "Medium" | "High" }) {
  return (
    <Pill tone={risk === "High" ? "danger" : risk === "Medium" ? "warn" : "teal"}>{risk} risk</Pill>
  );
}

export function SampleTag({ children = "Sample data" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded border border-dashed px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
      <FlaskConical className="h-3 w-3" /> {children}
    </span>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="card-shadow rounded-xl border bg-card p-4">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function Meter({ value, threshold }: { value: number; threshold?: number }) {
  return (
    <div className="relative h-2 w-full rounded-full bg-muted">
      <div
        className={cn(
          "h-2 rounded-full",
          threshold && value < threshold ? "bg-warning" : "bg-teal",
        )}
        style={{ width: `${value}%` }}
      />
      {threshold && (
        <div
          className="absolute -top-1 h-4 w-0.5 bg-navy"
          style={{ left: `${threshold}%` }}
          title={`Threshold ${threshold}%`}
        />
      )}
    </div>
  );
}

/** Placeholder body for a section that is in the navigation but not designed yet. */
export function PlannedSection({ purpose, planned }: { purpose: string; planned: string[] }) {
  return (
    <Panel title="Planned for this section" action={<SampleTag>Not built yet</SampleTag>}>
      <p className="text-sm text-muted-foreground">{purpose}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
        {planned.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </Panel>
  );
}

export function RunPill({ run }: { run: "Running" | "Paused" | "Stopped" }) {
  return (
    <Pill tone={run === "Running" ? "teal" : run === "Paused" ? "warn" : "danger"}>{run}</Pill>
  );
}
