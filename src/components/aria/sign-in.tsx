import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, FlaskConical, KeyRound, Loader2, Mail, ShieldCheck, Smartphone, Timer } from "lucide-react";
import { NodeField } from "@/components/aria/node-field";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useApp } from "@/lib/app-state";
import { OtpError, contactAria, maskEmail, requestAccess, sendCode, verifyCode } from "@/lib/email-otp";
import { linkOwner, rememberEntry, rememberedEntry, verifyLinkCode } from "@/lib/partner-link";
import { cn } from "@/lib/utils";

const LOGO = `${import.meta.env.BASE_URL}aria-logo-white.png`;
const RESEND_AFTER = 30;


const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Mode = "request" | "signin";
type Problem = { message: string; code?: string; next?: Mode };
const toProblem = (e: unknown): Problem => {
  if (!(e instanceof OtpError)) return { message: "Something went wrong. Try again." };
  const next: Mode | undefined =
    e.code === "declined" ? "request" : e.code === "already-approved" ? "signin" : undefined;
  return next ? { message: e.message, code: e.code, next } : { message: e.message, code: e.code };
};

const EMAIL_POINTS: [typeof ShieldCheck, string][] = [
  [Mail, "Verified with a one-time code sent to your work email. No passwords in Aria."],
  [Building2, "Each client's data stays in its own workspace and region."],
  [KeyRound, "Access by invitation: request access and the Aria team will be in touch."],
];

/**
 * The sign-in screen for the link this tab came in through (/kairos, where / goes, /sridhar or
 * /chad): it asks for a code from that link's owner (see src/lib/partner-link.ts).
 */
export function SignIn() {
  const fromPath = useRouterState({
    select: (st) => {
      const m = st.matches.at(-1);
      if (m?.routeId === "/$link") return String((m.params as { link?: string }).link ?? "").toLowerCase();
      return "";
    },
  });
  useEffect(() => {
    if (fromPath) rememberEntry(fromPath);
  }, [fromPath]);
  const entry = fromPath || rememberedEntry();
  return <LinkSignIn key={entry} slug={entry} />;
}

/**
 * Email sign-in. Not shown on any link at the moment (every link uses authenticator codes);
 * kept so it can be put back on a link.
 *
 * Access is by invitation. New people request access (the Aria team is emailed and approves);
 * approved people sign in with a one-time code by email. Everyone starts as Super Admin and can switch persona.
 */
export function EmailSignIn() {
  const { signIn, signedOutReason } = useApp();
  const [mode, setMode] = useState<Mode>("signin");
  const [step, setStep] = useState<"details" | "code" | "requested" | "contacted">("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [org, setOrg] = useState("");
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Problem | null>(null);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const address = email.trim().toLowerCase();
  const asking = mode === "request";
  const problems = {
    name: asking && name.trim().length < 2 ? "Enter your full name." : null,
    email: !EMAIL_RE.test(address) ? "Enter a valid work email." : null,
    org: asking && org.trim().length < 2 ? "Enter your organization." : null,
    agree: asking && !agree ? "Please accept to continue." : null,
  };
  const valid = Object.values(problems).every((p) => !p);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(toProblem(e));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const requestCode = () =>
    run(async () => {
      await sendCode(address);
      setCode("");
      setStep("code");
      setWait(RESEND_AFTER);
    });

  const submitRequest = () =>
    run(async () => {
      await requestAccess({ name: name.trim(), email: address, org: org.trim() });
      setStep("requested");
    });

  const contact = () =>
    run(async () => {
      await contactAria(address);
      setStep("contacted");
    });

  const verify = (value: string) =>
    value.length === 6
      ? run(async () => {
          const s = await verifyCode(address, value);
          signIn("superadmin", s.user, s.endsAt);
        })
      : undefined;

  const switchMode = (m: Mode) => {
    setMode(m);
    setStep("details");
    setError(null);
    setTouched(false);
  };

  const problemLine = (className?: string) =>
    error && (
      <p className={cn("text-sm text-destructive", className)}>
        {error.message}{" "}
        {error.code === "not-registered" && (
          <span className="mt-0.5 block text-muted-foreground">Your email is not registered. Contact Aria.</span>
        )}
        {error.next && (
          <button type="button" onClick={() => switchMode(error.next!)} className="font-medium text-primary hover:underline">
            {error.next === "request" ? "Request access" : "Sign in"}
          </button>
        )}
      </p>
    );

  return (
    <SignInFrame points={EMAIL_POINTS}>
          {step !== "contacted" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
              <FlaskConical className="h-3.5 w-3.5" /> Sandbox · sample data
            </span>
          )}

          {signedOutReason === "expired" && (
            <p role="status" className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
              Your session ended after 30 minutes. Sign in again to continue.
            </p>
          )}
          {step === "contacted" ? (
            <>
              <CheckCircle2 className="mt-6 h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-2xl font-semibold tracking-tight">We've let the Aria team know</h2>
              <p className="mt-2 text-sm text-muted-foreground">Check your inbox.</p>
            </>
          ) : step === "requested" ? (
            <>
              <CheckCircle2 className="mt-6 h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-2xl font-semibold tracking-tight">Request received</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Thanks, {name.trim().split(" ")[0]}. The Aria team will review your request and email an invitation to{" "}
                <span className="font-medium text-foreground">{address}</span> once it's approved.
              </p>
              <Button variant="outline" className="mt-6 h-11 w-full text-[15px]" onClick={() => switchMode("signin")}>
                Back to sign in
              </Button>
            </>
          ) : step === "details" ? (
            <>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight">
                {asking ? "Request access to Aria" : "Sign in to Aria"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {asking
                  ? "Tell us who you are. The Aria team reviews each request and emails you an invitation."
                  : "Enter your registered email. We'll email you a sign-in code."}
              </p>

              <form
                className="mt-6 space-y-3.5"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  setTouched(true);
                  if (valid && !busy) void (asking ? submitRequest() : requestCode());
                }}
              >
                {asking && (
                  <Field label="Full name" error={touched ? problems.name : null}>
                    <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={inputCls(touched && !!problems.name)} />
                  </Field>
                )}
                <Field label="Work email" error={touched ? problems.email : null}>
                  <input type="email" value={email} onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    autoComplete="email" className={inputCls(touched && !!problems.email)} />
                </Field>
                {asking && (
                  <>
                    <Field label="Organization" error={touched ? problems.org : null}>
                      <input value={org} onChange={(e) => setOrg(e.target.value)} autoComplete="organization" className={inputCls(touched && !!problems.org)} />
                    </Field>
                  </>
                )}
                {asking && (
                  <label className="flex items-start gap-2.5 pt-1 text-xs text-muted-foreground">
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                    <span className={cn(touched && problems.agree && "text-destructive")}>
                      I understand this is a sandbox for demos and every person, organization and figure inside is illustrative.
                    </span>
                  </label>
                )}
                {problemLine()}
                {!asking && error?.code === "not-registered" ? (
                  // Not invited: point them to the admin instead of a code that can't be sent.
                  <Button type="button" className="h-11 w-full text-[15px]" disabled={busy} onClick={() => void contact()}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Mail className="mr-1.5 h-4 w-4" /> Contact Aria</>}
                  </Button>
                ) : (
                  <Button type="submit" className="h-11 w-full text-[15px]" disabled={busy}>
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        {asking ? "Request access" : "Send code"} <ArrowRight className="ml-1.5 h-4 w-4" />
                      </>
                    )}
                  </Button>
                )}
              </form>

            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep("details");
                  setError(null);
                }}
                className="mt-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" /> Change email
              </button>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight">Check your email</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Enter the 6-digit code we sent to <span className="font-medium text-foreground">{maskEmail(address)}</span>. It expires in 10 minutes.
              </p>

              <div className="mt-6">
                <InputOTP
                  maxLength={6}
                  value={code}
                  onChange={(v) => {
                    setCode(v.replace(/\D/g, ""));
                    setError(null);
                  }}
                  onComplete={(v: string) => void verify(v)}
                  disabled={busy}
                  autoFocus
                  inputMode="numeric"
                  pattern="^[0-9]*$"
                  aria-label="6-digit code"
                >
                  <InputOTPGroup className="gap-2">
                    {Array.from({ length: 6 }, (_, i) => (
                      <InputOTPSlot key={i} index={i} className={cn("h-12 w-12 rounded-lg border text-lg font-semibold first:rounded-lg last:rounded-lg", error && "border-destructive")} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
                {problemLine("mt-3")}
              </div>

              <Button className="mt-6 h-11 w-full text-[15px]" disabled={busy || code.length !== 6} onClick={() => void verify(code)}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify and sign in"}
              </Button>

              <p className="mt-4 text-center text-sm text-muted-foreground">
                Didn't get it? Check spam, or{" "}
                {wait > 0 ? (
                  <span>resend in {wait}s</span>
                ) : (
                  <button type="button" disabled={busy} onClick={() => void requestCode()} className="font-medium text-primary hover:underline">
                    resend code
                  </button>
                )}
              </p>

            </>
          )}

    </SignInFrame>
  );
}

const inputCls = (bad: boolean) =>
  cn(
    "mt-1.5 h-11 w-full rounded-lg border bg-background px-3 text-[15px] outline-none focus:ring-2 focus:ring-primary/40",
    bad && "border-destructive",
  );

function Field({ label, error, children }: { label: string; error: string | null; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
    </label>
  );
}

function SignInFrame({ points, children }: { points: [typeof ShieldCheck, string][]; children: ReactNode }) {
  return (
    <div className="grid min-h-screen w-full bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand side */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-panel p-12 text-shell-foreground lg:flex">
        <NodeField className="absolute inset-0 h-full w-full" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "linear-gradient(90deg, color-mix(in oklab, var(--panel) 80%, transparent) 0%, color-mix(in oklab, var(--panel) 45%, transparent) 50%, transparent 100%)" }}
        />
        <img src={LOGO} alt="Aria" className="relative h-9 w-auto self-start" />
        <div className="relative max-w-lg">
          <div className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Aria XAI platform</div>
          <h1 className="mt-3 text-[36px] font-semibold leading-[1.12] tracking-tight">
            Enterprise neurosymbolic AI and agentic workforces for regulated industries.
          </h1>
          <ul className="mt-9 space-y-3.5 text-sm">
            {points.map(([I, t], i) => {
              return (
                <li key={i} className="flex items-center gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-primary">
                    <I className="h-4 w-4" />
                  </span>
                  <span className="text-shell-foreground/80">{t}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="relative text-xs text-shell-muted">Aria Synapse 2026.12 RC · Sandbox</div>
      </div>

      {/* Form side */}
      <div className="flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <img src={LOGO} alt="Aria" className="mb-8 h-7 w-auto invert lg:hidden dark:invert-0" />
          {children}
        </div>
      </div>
    </div>
  );
}

const linkPoints = (owner: string): [typeof ShieldCheck, string][] => [
  [Smartphone, `${owner} gives you a 6-digit code from their authenticator app. No account or password needed.`],
  [Timer, "Each code works once, and a sign-in lasts 30 minutes."],
  [Building2, "Everything inside is a sandbox with illustrative sample data."],
];

/** A partner link (/sridhar, /chad...): the customer enters the code the link's owner reads them. */
function LinkSignIn({ slug }: { slug: string }) {
  const { signIn, signedOutReason } = useApp();
  const [owner, setOwner] = useState<string | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    linkOwner(slug).then(
      (name) => live && setOwner(name),
      (e: unknown) => live && setMissing(e instanceof OtpError ? e.message : "Something went wrong. Try again."),
    );
    return () => {
      live = false;
    };
  }, [slug]);

  const verify = async (value: string) => {
    if (value.length !== 6 || !owner || busy) return;
    setBusy(true);
    setError(null);
    try {
      const s = await verifyLinkCode(slug, value, owner);
      signIn("superadmin", s.user, s.endsAt);
    } catch (e) {
      setError(e instanceof OtpError ? e.message : "Something went wrong. Try again.");
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SignInFrame points={linkPoints(owner ?? "The person who sent you this link")}>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
        <FlaskConical className="h-3.5 w-3.5" /> Sandbox · sample data
      </span>
      {signedOutReason === "expired" && (
        <p role="status" className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          Your session ended after 30 minutes. Ask {owner ?? "for"} a new code to continue.
        </p>
      )}
      {missing ? (
        <>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight">Link not valid</h2>
          <p className="mt-2 text-sm text-muted-foreground">{missing}</p>
        </>
      ) : !owner ? (
        <Loader2 className="mt-8 h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight">Sign in to Aria</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter the 6-digit code from <span className="font-medium text-foreground">{owner}</span>. Codes change every 30 seconds.
          </p>
          <div className="mt-6">
            <InputOTP
              maxLength={6}
              value={code}
              onChange={(v) => {
                setCode(v.replace(/\D/g, ""));
                setError(null);
              }}
              onComplete={(v: string) => void verify(v)}
              disabled={busy}
              autoFocus
              inputMode="numeric"
              pattern="^[0-9]*$"
              aria-label="6-digit code"
            >
              <InputOTPGroup className="gap-2">
                {Array.from({ length: 6 }, (_, i) => (
                  <InputOTPSlot key={i} index={i} className={cn("h-12 w-12 rounded-lg border text-lg font-semibold first:rounded-lg last:rounded-lg", error && "border-destructive")} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          </div>
          <Button className="mt-6 h-11 w-full text-[15px]" disabled={busy || code.length !== 6} onClick={() => void verify(code)}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Verify and sign in <ArrowRight className="ml-1.5 h-4 w-4" /></>}
          </Button>
        </>
      )}
    </SignInFrame>
  );
}
