# Access service on the sandbox server

The site is static (nginx serves `/srv/aria`). Access requests, invitations and sign-in codes need
one small process, `server/otp-server.ts`, bundled by CI into `~/aria-otp/` and run by systemd.
nginx forwards `/api/otp/` to it on `127.0.0.1:8787`.

Accounts are kept in a SQLite file, `/var/lib/aria-otp/aria.db`, built into bun: there is no
separate database to install. systemd creates the folder; deploys never touch it. Back it up by
copying the file (`sudo sqlite3 /var/lib/aria-otp/aria.db ".backup /tmp/aria.db"` or stop the service and copy).

## Automatic setup (CI)

Every deploy runs `deploy/setup-server.sh` on the EC2: it installs bun if missing, writes
`/etc/aria-otp.env` from the GitHub secrets (OTP_SECRET, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS,
OTP_FROM), installs the systemd service and `aria-accounts`, adds the `/api/otp/` route to nginx
(next to `root /srv/aria;`, restored if `nginx -t` fails) and checks the service answers. Only then
is the new site published. The manual steps below are the same thing by hand.

## Manual setup (on the EC2, as ec2-user)

1. Install bun: `curl -fsSL https://bun.sh/install | bash`
2. Settings file, readable by root only:
   ```bash
   sudo install -m 600 /dev/null /etc/aria-otp.env
   sudo nano /etc/aria-otp.env
   ```
   ```
   OTP_SECRET=<openssl rand -hex 32>
   OTP_FROM="Aria <getstarted@ariax.ai>"
   TEAM_EMAIL=getstarted@ariax.ai
   APP_URL=https://sandbox.ariax.ai
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=getstarted@ariax.ai
   SMTP_PASS=<Google app password for getstarted@ariax.ai>
   ```
3. Service: copy `deploy/aria-otp.service` to `/etc/systemd/system/`, then
   `sudo systemctl daemon-reload && sudo systemctl enable aria-otp`
   (it starts after the next deploy puts the files in `~/aria-otp/`, or `sudo systemctl start aria-otp`).
4. nginx: add `deploy/nginx-otp.conf` inside the `server { }` block of `/etc/nginx/conf.d/aria.conf`,
   then `sudo nginx -t && sudo systemctl reload nginx`.
5. Account command: `sudo install -m 755 deploy/aria-accounts.sh /usr/local/bin/aria-accounts`.
6. Let the Aria team in first, without the request step:
   `sudo aria-accounts add someone@ariax.ai "Their Name" "Aria"`

Check: `sudo journalctl -u aria-otp -f` shows `[aria] access service … emailing via smtp.gmail.com`.

## Day to day

- A request arrives in `TEAM_EMAIL` with a **Review request** button: approve (emails the invitation) or decline.
- `sudo aria-accounts list` shows everyone; `approve`, `decline`, `revoke <email>` change access.
