import { useState } from "react";
import { ArrowRight, Building2, FlaskConical, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { AriaMark } from "@/components/aria/logo";
import { Button } from "@/components/ui/button";
import { ROLES, type Role } from "@/lib/aria-data";
import { useApp } from "@/lib/app-state";
import { cn } from "@/lib/utils";

/** Sample people for each persona; the email decides the organization and its company login. */
const PEOPLE: Record<Role, { email: string; org: string; idp: string }> = {
  superadmin: { email: "nadia@kairos.example", org: "Kairos", idp: "Kairos company login" },
  builder: { email: "jessica@kairos.example", org: "Kairos", idp: "Kairos company login" },
  supervisor: { email: "carlos.reyes@halden.example", org: "Halden Health System", idp: "Halden company login" },
  reviewer: { email: "m.grant@halden.example", org: "Halden Health System", idp: "Halden company login" },
  operator: { email: "ryan.brooks@velora.example", org: "Velora Mobile", idp: "Velora company login" },
  compliance: { email: "linda.tran@velora.example", org: "Velora Mobile", idp: "Velora company login" },
};
const roleForEmail = (email: string) =>
  (Object.keys(PEOPLE) as Role[]).find((r) => PEOPLE[r].email === email.trim().toLowerCase());

type Step = "email" | "sso" | "mfa";

/** Sandbox sign-in. Simulated: there are no passwords in Aria, people use their company login. */
export function SignIn() {
  const { signIn } = useApp();
  const [email, setEmail] = useState(PEOPLE.superadmin.email);
  const [step, setStep] = useState<Step>("email");
  const role = roleForEmail(email);
  const person = role ? PEOPLE[role] : null;

  const go = () => {
    if (!role) return;
    setStep("sso");
    setTimeout(() => setStep("mfa"), 900);
    setTimeout(() => signIn(role), 1800);
  };

  return (
    <div className="grid min-h-screen w-full bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand side */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-panel p-10 text-shell-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 55%, transparent), transparent 70%)" }}
        />
        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#efeadf] text-[#0b0b0b] shadow-lg shadow-black/30">
            <AriaMark className="h-8 w-8" />
          </span>
          <span className="text-lg font-semibold tracking-[0.2em]">ARIA</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-[34px] font-semibold leading-tight">The control plane for Kairos agents.</h1>
          <p className="mt-3 text-[15px] text-shell-muted">
            Watch agents at work in Agent Space. Govern, approve and release in Control Tower. Every action checked, every decision on the record.
          </p>
          <ul className="mt-8 space-y-3 text-sm">
            {[
              [ShieldCheck, "Company login with multi-factor sign-in. No passwords in Aria."],
              [Building2, "Each client's data stays in its own workspace and region."],
              [KeyRound, "Kairos support access is time-limited and logged."],
            ].map(([Icon, t], i) => {
              const I = Icon as typeof ShieldCheck;
              return (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 text-primary">
                    <I className="h-4 w-4" />
                  </span>
                  <span className="text-shell-foreground/85">{t as string}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="relative text-xs text-shell-muted">Kairos · Aria Synapse 2026.12 RC</div>
      </div>

      {/* Form side */}
      <div className="flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#efeadf] text-[#0b0b0b]">
              <AriaMark className="h-7 w-7" />
            </span>
            <span className="text-base font-semibold tracking-[0.2em]">ARIA</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
            <FlaskConical className="h-3.5 w-3.5" /> Sandbox · sample data
          </span>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight">Sign in to Aria</h2>
          <p className="mt-1 text-sm text-muted-foreground">Use your work email. We'll send you to your company's login.</p>

          {step === "email" ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                go();
              }}
            >
              <label className="block">
                <span className="text-sm font-medium">Work email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="off"
                  className={cn(
                    "mt-1.5 h-11 w-full rounded-lg border bg-background px-3 text-[15px] outline-none focus:ring-2 focus:ring-primary/40",
                    email && !role && "border-amber-500",
                  )}
                />
              </label>
              {person ? (
                <div className="flex items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{ROLES[role!].initials}</span>
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate font-medium">{ROLES[role!].person}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {ROLES[role!].label} · {person.org}
                    </span>
                  </span>
                </div>
              ) : (
                <p className="text-xs text-amber-700 dark:text-amber-400">Not a sample account. Pick one of the sample people below.</p>
              )}
              <Button type="submit" className="h-11 w-full text-[15px]" disabled={!role}>
                Continue with company login <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </form>
          ) : (
            <div className="mt-6 space-y-3" aria-live="polite">
              {(
                [
                  ["sso", `Signing in with ${person?.idp ?? "your company login"}`],
                  ["mfa", "Multi-factor check approved"],
                ] as const
              ).map(([s, t]) => {
                const done = s === "sso" ? step === "mfa" : false;
                const now = step === s;
                return (
                  <div key={s} className={cn("flex items-center gap-3 rounded-lg border px-3 py-3 text-sm", !done && !now && "opacity-50")}>
                    {done ? (
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    ) : now ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    ) : (
                      <span className="h-4 w-4 rounded-full border" />
                    )}
                    {t}
                  </div>
                );
              })}
              <p className="text-xs text-muted-foreground">Simulated. Nothing leaves this browser.</p>
            </div>
          )}

          {step === "email" && (
            <div className="mt-8">
              <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <span>Sample people</span>
                <span className="h-px flex-1 bg-border" />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(PEOPLE) as Role[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setEmail(PEOPLE[r].email)}
                    className={cn(
                      "rounded-lg border px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted",
                      role === r && "border-primary bg-primary/5",
                    )}
                  >
                    <span className="block truncate font-medium">{ROLES[r].person}</span>
                    <span className="block truncate text-muted-foreground">{ROLES[r].label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="mt-10 text-xs text-muted-foreground">Sandbox for demos. All people, organizations and figures are illustrative.</p>
        </div>
      </div>
    </div>
  );
}
