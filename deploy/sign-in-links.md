# Sign-in links

Three links to the same sandbox, each with its own code giver:

| Link | Code comes from |
|---|---|
| `https://sandbox.ariax.ai/kairos` (the plain domain goes here) | Kairos team's authenticator app |
| `https://sandbox.ariax.ai/sridhar` | Sridhar's authenticator app |
| `https://sandbox.ariax.ai/chad` | Chad's authenticator app |

The link owner sends the link to a customer and reads them the 6-digit code shown in their
authenticator app. The code opens a 30-minute session. Codes change every 30 seconds and each
code works once.

## How it works

- Each link has a random secret. Its QR code is that secret in picture form; scanning it puts a
  copy in the owner's authenticator app.
- The phone and the server both turn the secret plus the current time into the same 6 digits
  (TOTP, RFC 6238). They never talk to each other.
- The server keeps the secret only encrypted, in the access service database
  (`/var/lib/aria-otp/aria.db`, tables `links` and `link_sign_ins`), locked with a key made from
  `OTP_SECRET`. Nothing is in git.
- No new environment secrets. Do not change `OTP_SECRET`: the links would stop working until each
  is rotated. In production it must be at least 32 characters (the service won't start otherwise).
- Anyone with a QR code or setup key can make codes. Send them privately, delete them after
  scanning. Leaked or lost phone: `link rotate <name>`.

## Sessions

- A correct code starts a session on the server (table `sessions`). The browser gets only a random
  token in a cookie (`aria_session`: HttpOnly, Secure, SameSite=Strict, sent only to `/api/otp`);
  the database keeps a hash of it. The app asks `GET /api/otp/session` on every load, so editing
  the browser's storage does not sign anyone in.
- A session ends 30 minutes after sign-in, on sign-out, or at once when its link is disabled,
  rotated or removed (or, for an email sign-in, the account is revoked or removed).
- The site's own files, including the illustrative sample data, are still public; sessions guard
  the app, not those files.

Code: `server/totp.ts` (codes), `server/links.ts` (link rules), `server/sessions.ts`,
`server/app.ts` (endpoints), `server/db.ts` (tables), `src/lib/partner-link.ts`,
`src/lib/session-api.ts`, `src/lib/app-state.tsx`, `src/components/aria/sign-in.tsx`.
Tests: `src/test/partner-links.test.ts`, `src/test/access-api.test.ts`.

The server log (`sudo journalctl -u aria-otp`) records each sign-in, wrong code and lockout, with
the link and the address.

## Commands

Locally `bun run accounts link ...` (needs `OTP_SECRET`); on the server `sudo aria-accounts link ...`.

```
link list                              links, sign-in counts, last sign-in
link add <name> "<Owner>" [--png f]    new secret; prints the QR code (and saves it with --png)
link import <name> "<Owner>"           setup key on stdin; keeps an already scanned QR code working
link rotate <name> [--png f]           new secret and QR code; the old one and open sessions stop at once
link disable <name> | enable <name>    disable also ends open sessions
link remove <name>                     also ends open sessions
link code <name>                       current code, to check against the owner's phone
```

## Putting it on the sandbox server

1. Deploy the branch (CI/CD deploys `main` and the branches listed in `.github/workflows/ci-cd.yml`,
   currently including `feature/new-otp-strategy`). The smoke test warns, without failing, about
   links not set up yet.
2. Load the Sridhar and Chad keys made beforehand, so the QR codes they already scanned keep
   working. The keys are in `data/sign-in-links/setup-keys.txt` on Vishal's PC (git-ignored):
   ```
   ssh -i ~/.ssh/aria-xai-demo.pem ec2-user@sandbox.ariax.ai 'sudo aria-accounts link import sridhar "Sridhar"' <<< "<Sridhar's setup key>"
   ssh -i ~/.ssh/aria-xai-demo.pem ec2-user@sandbox.ariax.ai 'sudo aria-accounts link import chad "Chad"' <<< "<Chad's setup key>"
   ```
3. Make the Kairos link on the server and scan it with the Kairos phone:
   `ssh ... 'sudo aria-accounts link add kairos "Kairos"'`
4. Check: `sudo aria-accounts link code sridhar` shows the same code as Sridhar's phone; then
   `sudo aria-accounts link list`.
5. Delete `data/sign-in-links/` (keys and QR images) once everyone has scanned and the server is set up.

## One-time setup for the link owner (Microsoft Authenticator)

Send this with the QR code image, privately:

1. Install **Microsoft Authenticator** on your phone (App Store or Google Play) and open it.
2. Tap **+** (Add account), then **Other account (Google, Facebook, etc.)**.
3. Allow the camera and scan the QR code image we sent you.
   (No camera? Tap **Or enter code manually**, give it any name, and type the setup key.)
4. You'll see an entry **Aria sandbox** with a 6-digit code that changes every 30 seconds.
   That's it: you only do this once.
5. Then delete the QR code image from your email or chat.

**Giving someone access:** send them your link (e.g. `https://sandbox.ariax.ai/sridhar`). When
they open it, open Microsoft Authenticator and read them the current 6-digit code. They get
30 minutes; after that they ask you for a new code. If two people sign in at the same time,
give the second one the next code (each code works once).
