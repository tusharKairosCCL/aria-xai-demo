#!/usr/bin/env bash
# Manage Aria accounts on the sandbox server. Install once:
#   sudo install -m 755 deploy/aria-accounts.sh /usr/local/bin/aria-accounts
# Then: sudo aria-accounts list | add <email> "<name>" "<org>" | approve <email> | decline <email> | revoke <email> | remove <email>
# Partner links:  sudo aria-accounts link list | link add <slug> "<owner>" | link rotate <slug> | link disable <slug> | link code <slug>
set -euo pipefail
set -a; . /etc/aria-otp.env; set +a
export OTP_DB_PATH=/var/lib/aria-otp/aria.db
exec runuser -u ec2-user -- /home/ec2-user/.bun/bin/bun /home/ec2-user/aria-otp/accounts-cli.mjs "$@"
