#!/usr/bin/env bash
# Sets up (or updates) the Aria access service on the sandbox EC2. Run by CI on every deploy,
# after the service files are in ~/aria-otp and /etc/aria-otp.env has been written.
# Safe to run again: each step only changes what is missing or different.
# Fails (non-zero) before the new site is published if the service does not answer.
set -euo pipefail

HERE="$HOME/aria-otp"
BUN="$HOME/.bun/bin/bun"
SNIPPET=/etc/nginx/aria-otp.locations
INCLUDE="include $SNIPPET;"

say() { echo "[setup] $*"; }

# 1. bun (the service runs on it; SQLite is built in).
if [ ! -x "$BUN" ]; then
  say "installing bun"
  command -v unzip >/dev/null || sudo dnf install -y -q unzip
  curl -fsSL https://bun.sh/install | bash >/dev/null
fi
say "bun $("$BUN" --version)"

# 2. Settings file must exist (CI writes it from GitHub secrets).
sudo test -s /etc/aria-otp.env || { say "missing /etc/aria-otp.env"; exit 1; }

# 3. systemd service and the account command.
if ! sudo cmp -s "$HERE/deploy/aria-otp.service" /etc/systemd/system/aria-otp.service; then
  say "installing aria-otp.service"
  sudo install -m 644 "$HERE/deploy/aria-otp.service" /etc/systemd/system/aria-otp.service
  sudo systemctl daemon-reload
fi
sudo systemctl enable -q aria-otp
sudo install -m 755 "$HERE/deploy/aria-accounts.sh" /usr/local/bin/aria-accounts
sudo systemctl restart aria-otp

# 4. nginx: forward /api/otp/ to the service, inside the server block that serves the site.
sudo install -m 644 "$HERE/deploy/nginx-otp.conf" "$SNIPPET"
mapfile -t CONFS < <(sudo grep -lE '^\s*root\s+/srv/aria/?\s*;' /etc/nginx/conf.d/*.conf 2>/dev/null || true)
[ "${#CONFS[@]}" -gt 0 ] || { say "no nginx config with 'root /srv/aria;' found"; exit 1; }
for conf in "${CONFS[@]}"; do
  if sudo grep -qF "$INCLUDE" "$conf"; then continue; fi
  say "adding /api/otp/ to $conf"
  sudo cp -p "$conf" "$conf.bak-aria-otp"
  sudo sed -i -E "s#^(\s*)root\s+/srv/aria/?\s*;#&\n\1$INCLUDE#" "$conf"
done
if ! sudo nginx -t -q; then
  say "nginx rejected the change; restoring"
  for conf in "${CONFS[@]}"; do [ -f "$conf.bak-aria-otp" ] && sudo mv "$conf.bak-aria-otp" "$conf"; done
  sudo nginx -t -q
  exit 1
fi
sudo systemctl reload nginx

# 5. Check: the service answers directly and through nginx (a bad email address sends nothing).
# Answers are captured before matching: piping curl into `grep -q` breaks under pipefail.
probe() { curl -sS --max-time 10 -X POST -H 'Content-Type: application/json' -d '{"email":"x"}' "$@" 2>&1 || true; }
answer=""
for i in $(seq 1 20); do
  answer=$(probe http://127.0.0.1:8787/api/otp/send)
  [[ $answer == *bad-email* ]] && break
  sleep 0.5
done
if [[ $answer != *bad-email* ]]; then
  say "service not answering: $answer"
  sudo journalctl -u aria-otp -n 30 --no-pager
  exit 1
fi
answer=$(probe --resolve sandbox.ariax.ai:443:127.0.0.1 https://sandbox.ariax.ai/api/otp/send)
[[ $answer == *bad-email* ]] || answer=$(probe https://sandbox.ariax.ai/api/otp/send)
if [[ $answer != *bad-email* ]]; then
  say "nginx is not forwarding /api/otp/: $answer"
  exit 1
fi
say "access service is up: $(sudo journalctl -u aria-otp -n 1 --no-pager -o cat)"
