/** Email and page content. Anything a person typed (name, organization, email) is escaped. */
import type { Account } from "./accounts";

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const wrap = (body: string) =>
  `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:480px;color:#111;line-height:1.5">${body}</div>`;
const button = (href: string, label: string) =>
  `<p style="margin:20px 0"><a href="${esc(href)}" style="background:#0e7490;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">${esc(label)}</a></p>`;

/** `fromName` and `replyTo`: for team emails, show who the request is from and let Reply go to them. */
export type Mail = { subject: string; text: string; html: string; fromName?: string; replyTo?: string };

const who = (rows: [string, string][]) =>
  `<table style="border-collapse:collapse;margin:8px 0 4px">${rows
    .map(([k, v]) => `<tr><td style="color:#555;padding:3px 14px 3px 0">${k}</td><td style="font-weight:600">${esc(v)}</td></tr>`)
    .join("")}</table>`;

export function codeEmail(code: string, minutes: number): Mail {
  return {
    subject: "Your Aria verification code",
    text: `Your Aria verification code is ${code}\n\nIt expires in ${minutes} minutes. If you didn't ask for it, ignore this email.`,
    html: wrap(`<p>Your Aria verification code is</p>
<p style="font-size:28px;font-weight:600;letter-spacing:6px;margin:12px 0">${esc(code)}</p>
<p style="color:#555">It expires in ${minutes} minutes. If you didn't ask for it, ignore this email.</p>`),
  };
}

export function requestEmail(a: Account, reviewUrl: string): Mail {
  return {
    subject: `Access request from ${a.name} (${a.email})`,
    fromName: `${a.name} via Aria`,
    replyTo: a.email,
    text: `New request for access to Aria\n\nRequested by: ${a.name}\nEmail: ${a.email}\nOrganization: ${a.org}\n\nReview and approve or decline: ${reviewUrl}\n(The link works for 14 days.)`,
    html: wrap(`<p><strong>New request for access to Aria</strong></p>
${who([["Requested by", a.name], ["Email", a.email], ["Organization", a.org]])}
${button(reviewUrl, "Review request")}
<p style="color:#555;font-size:13px">Approving sends them an invitation to sign in. Reply to this email to write to them. The link works for 14 days.</p>`),
  };
}

export function invitationEmail(a: Account, appUrl: string): Mail {
  return {
    subject: "You're invited to Aria",
    text: `Hi ${a.name},\n\nYour request for access to Aria has been approved.\n\nSign in at ${appUrl} with this email address (${a.email}). We'll email you a one-time code; there is no password.\n\nThe Aria team`,
    html: wrap(`<p>Hi ${esc(a.name)},</p>
<p>Your request for access to Aria has been approved.</p>
${button(appUrl, "Sign in to Aria")}
<p style="color:#555">Use this email address (${esc(a.email)}). We'll email you a one-time code; there is no password.</p>
<p>The Aria team</p>`),
  };
}

/** A small standalone page for the review link (opened from the team's email). */
export function page(title: string, body: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} · Aria</title></head>
<body style="margin:0;background:#f6f7f9"><main style="max-width:480px;margin:48px auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:28px">
${wrap(`<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>${body}`)}</main></body></html>`;
}

export function reviewPage(a: Account, token: string) {
  const status =
    a.status === "pending"
      ? ""
      : `<p style="background:#fef3c7;padding:8px 12px;border-radius:8px">Already ${esc(a.status)}.</p>`;
  const form = (decision: "approve" | "decline", label: string, bg: string) =>
    `<form method="post" action="/api/otp/review" style="display:inline">
<input type="hidden" name="token" value="${esc(token)}"><input type="hidden" name="decision" value="${decision}">
<button style="background:${bg};color:#fff;border:0;padding:10px 18px;border-radius:8px;font-weight:600;cursor:pointer;margin-right:8px">${label}</button></form>`;
  return page(
    "Access request",
    `${status}<table style="border-collapse:collapse;margin-bottom:20px">
<tr><td style="color:#555;padding:3px 12px 3px 0">Name</td><td>${esc(a.name)}</td></tr>
<tr><td style="color:#555;padding:3px 12px 3px 0">Email</td><td>${esc(a.email)}</td></tr>
<tr><td style="color:#555;padding:3px 12px 3px 0">Organization</td><td>${esc(a.org)}</td></tr>
<tr><td style="color:#555;padding:3px 12px 3px 0">Requested</td><td>${esc(new Date(a.requestedAt).toUTCString())}</td></tr>
</table>
${a.status === "pending" || a.status === "declined" ? form("approve", "Approve and send invitation", "#0e7490") : ""}
${a.status === "pending" ? form("decline", "Decline", "#6b7280") : ""}`,
  );
}

/** `asked`: they clicked Contact Aria; otherwise they only tried to sign in. */
export function signInAttemptEmail(email: string, inviteUrl: string, asked = false): Mail {
  const lead = asked
    ? `${email} isn't registered and clicked Contact Aria to ask for an invitation.`
    : `${email} tried to sign in to Aria but isn't registered.`;
  return {
    subject: asked ? `Access request from ${email}` : `Sign-in attempt from ${email} (not invited)`,
    fromName: `${email} via Aria`,
    replyTo: email,
    text: `${lead}\n\nRequested by: ${email}\n\nTo let them in, send them an invitation: ${inviteUrl}\n(The link works for 14 days. If you don't recognise the address, ignore this email.)`,
    html: wrap(`<p><strong>${esc(lead)}</strong></p>
${who([[asked ? "Requested by" : "Tried to sign in", email]])}
${button(inviteUrl, "Send invitation")}
<p style="color:#555;font-size:13px">You can add their name and organization before sending. Reply to this email to write to them. The link works for 14 days. If you don't recognise the address, ignore this email.</p>`),
  };
}

export function invitePage(email: string, token: string, status: string | null) {
  if (status === "approved")
    return page("Already invited", `<p>${esc(email)} already has access. Nothing to do.</p>`);
  if (status === "revoked")
    return page("Access turned off", `<p>Access for ${esc(email)} was revoked. Restore it with <code>aria-accounts</code> if that was a mistake.</p>`);
  const field = (name: string, label: string) =>
    `<label style="display:block;margin:0 0 12px"><span style="display:block;font-size:13px;color:#555;margin-bottom:4px">${label}</span>
<input name="${name}" maxlength="160" style="width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #d1d5db;border-radius:8px;font-size:15px"></label>`;
  return page(
    "Invite to Aria",
    `<p>Send an invitation to <strong>${esc(email)}</strong>. They can then sign in with a code sent to that address.</p>
<form method="post" action="/api/otp/invite">
<input type="hidden" name="token" value="${esc(token)}">
${field("name", "Name (optional)")}
${field("org", "Organization (optional)")}
<button style="background:#0e7490;color:#fff;border:0;padding:10px 18px;border-radius:8px;font-weight:600;cursor:pointer">Send invitation</button>
</form>`,
  );
}
