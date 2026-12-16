#!/bin/bash
# Pull-based deploy. Runs on the server every 2 minutes (systemd timer, see install.sh).
# When origin/main has a new commit: update code → build → migrate → health check.
#
# Wipe the database: change the number in deploy/reset-database and push to main.
# Log: /var/log/gato-deploy.log    Manual run: systemctl start gato-autodeploy
#
# Everything is inside main() so bash has read the whole file before `git reset`
# replaces it on disk.

main() {
  set -euo pipefail
  local app_dir
  app_dir="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"
  cd "$app_dir"

  exec 9>/var/lock/gato-autodeploy.lock
  flock -n 9 || exit 0   # a deploy is already running

  if docker compose version >/dev/null 2>&1; then dc() { docker compose "$@"; }
  else dc() { docker-compose "$@"; }; fi

  git fetch --quiet origin main
  local target attempted
  target="$(git rev-parse origin/main)"
  attempted="$(cat .deploy-attempted 2>/dev/null || true)"
  [ "$target" = "$attempted" ] && exit 0   # nothing new (or this commit already tried)

  echo "$target" > .deploy-attempted       # try each commit once; a failure waits for the next push
  log "== Deploying ${target:0:7}"

  git reset --hard --quiet "$target"       # .env and .deploy-* are git-ignored, so kept
  set_env DEPLOYED_SHA "${target:0:7}"

  local wanted applied
  wanted="$(tr -dc '0-9' < deploy/reset-database 2>/dev/null || echo 0)"
  applied="$(cat .deploy-reset-applied 2>/dev/null || echo "$wanted")"
  if [ "$wanted" != "$applied" ]; then
    log "   database reset requested ($applied → $wanted): deleting database"
    dc down -v
  fi
  echo "$wanted" > .deploy-reset-applied

  log "   building and starting"
  dc up -d --build --remove-orphans

  for _ in $(seq 1 30); do
    dc exec -T db pg_isready -U horoscope -q </dev/null && break
    sleep 2
  done

  for f in $(ls api/migrations/*.sql | sort); do
    log "   migration $f"
    dc exec -T db psql -q -v ON_ERROR_STOP=1 -U horoscope -d horoscope < "$f"
  done

  for _ in $(seq 1 30); do
    if curl -fsS http://localhost:3001/health </dev/null | grep -q "\"version\":\"${target:0:7}\""; then
      log "== Deploy OK ${target:0:7}"
      echo "$target" > .deploy-ok
      exit 0
    fi
    sleep 2
  done
  log "== Deploy FAILED ${target:0:7} — API logs:"
  dc logs --tail 50 api </dev/null >> /var/log/gato-deploy.log 2>&1
  exit 1
}

log() { echo "$(date -u +%FT%TZ) $*" | tee -a /var/log/gato-deploy.log; }

# Set or replace KEY=value in .env without printing the value
set_env() {
  touch .env
  grep -v "^$1=" .env > .env.tmp || true
  printf '%s=%s\n' "$1" "$2" >> .env.tmp
  mv .env.tmp .env
  chmod 600 .env
}

main "$@"
exit
