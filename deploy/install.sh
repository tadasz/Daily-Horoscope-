#!/bin/bash
# One-time setup on the server (run as root):
#   curl -fsSL https://raw.githubusercontent.com/tadasz/Daily-Horoscope-/main/deploy/install.sh | bash
#
# Finds the app's checkout, points it at GitHub over HTTPS (public repo, no key needed),
# makes sure a strong ADMIN_TOKEN is set, and installs a timer that runs
# deploy/autodeploy.sh every 2 minutes. Then runs the first deploy.
# Override the detected folder with:  ... | APP_DIR=/path/to/app bash

main() {
  set -euo pipefail
  [ "$(id -u)" = 0 ] || { echo "Please run as root"; exit 1; }
  local repo_url="${REPO_URL:-https://github.com/tadasz/Daily-Horoscope-.git}"
  local app_dir="${APP_DIR:-}"

  if [ -z "$app_dir" ]; then
    # Look for an existing checkout of this repo (it has api/ and astro/ next to docker-compose.yml)
    app_dir="$(find / -xdev -maxdepth 5 -name docker-compose.yml 2>/dev/null \
      | while read -r f; do d="$(dirname "$f")"; if [ -d "$d/api" ] && [ -d "$d/astro" ]; then echo "$d"; fi; done \
      | sed -n 1p || true)"  # find/no-match errors must not trip set -e
  fi
  if [ -z "$app_dir" ]; then
    # Don't start a second stack next to other apps on this server (port clashes)
    echo "Daily Horoscope is not installed on this server — nothing changed."
    echo "Other apps here:"; docker ps --format '  {{.Names}}  {{.Ports}}' 2>/dev/null || true
    echo "If it lives in a folder I missed, run:  curl -fsSL <same URL> | APP_DIR=/that/folder bash"
    exit 1
  fi
  echo "App folder: $app_dir"
  cd "$app_dir"

  if [ ! -d .git ]; then
    echo "$app_dir is not a git checkout — converting it"
    git init --quiet && git remote add origin "$repo_url"
  fi
  git remote set-url origin "$repo_url"
  git fetch --quiet origin main </dev/null
  echo "Latest code on GitHub: $(git log --oneline -1 origin/main)"

  # Admin password: replace a missing or publicly known one
  touch .env && chmod 600 .env
  local current
  current="$(grep '^ADMIN_TOKEN=' .env | cut -d= -f2- || true)"
  if [ -z "$current" ] || [ "$current" = "gato-admin-2026" ]; then
    local token
    token="$(openssl rand -hex 16)"
    grep -v '^ADMIN_TOKEN=' .env > .env.tmp || true
    echo "ADMIN_TOKEN=$token" >> .env.tmp && mv .env.tmp .env && chmod 600 .env
    echo
    echo "  New admin password (write it down): $token"
    echo "  Admin dashboard: /admin/dashboard?token=$token"
    echo
  fi
  grep -q '^ANTHROPIC_API_KEY=.\+' .env || echo "WARNING: ANTHROPIC_API_KEY is missing in $app_dir/.env — emails will fail"

  # Don't wipe the database on first deploy; later changes to deploy/reset-database will
  tr -dc '0-9' < <(git show origin/main:deploy/reset-database 2>/dev/null || echo 0) > .deploy-reset-applied
  rm -f .deploy-attempted

  cat > /etc/systemd/system/gato-autodeploy.service <<EOF
[Unit]
Description=Deploy Daily Horoscope from GitHub main
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/bin/bash $app_dir/deploy/autodeploy.sh
TimeoutStartSec=1200
EOF

  cat > /etc/systemd/system/gato-autodeploy.timer <<'EOF'
[Unit]
Description=Check GitHub for a new Daily Horoscope version every 2 minutes

[Timer]
OnBootSec=1min
OnUnitActiveSec=2min
Persistent=true

[Install]
WantedBy=timers.target
EOF

  # The service file needs the script to exist before the first fetch lands
  git reset --hard --quiet origin/main
  systemctl daemon-reload
  systemctl enable --now gato-autodeploy.timer >/dev/null

  echo "Running first deploy (takes a few minutes)…"
  systemctl start gato-autodeploy.service || true
  tail -n 25 /var/log/gato-deploy.log 2>/dev/null || true
  echo
  echo "Done. The server now deploys every push to main automatically."
}

main "$@" </dev/null
exit
