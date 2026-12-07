#!/usr/bin/env bash
# Launch, doctor, and cleanup an isolated Mi Caja instance for verification.
# Never kill by process name. Never touch the user's DATABASE_URL or port 3000
# unless this run created that process.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
STATE_DIR="${MI_CAJA_VERIFY_STATE:-$ROOT/.cursor/skills/verify-mi-caja/.run}"
STATE_FILE="$STATE_DIR/state.env"
LOG_FILE="$STATE_DIR/next.log"
DEFAULT_PORT=3010

host_of() {
  python3 -c 'import os,sys,urllib.parse; print(urllib.parse.urlparse(sys.argv[1]).hostname or "")' "$1"
}

db_name_of() {
  python3 -c 'import sys,urllib.parse; p=urllib.parse.urlparse(sys.argv[1]); print((p.path or "/").lstrip("/").split("?")[0])' "$1"
}

load_state() {
  if [[ ! -f "$STATE_FILE" ]]; then
    echo "doctor: no state file at $STATE_FILE (this run did not launch)" >&2
    return 1
  fi
  # shellcheck disable=SC1090
  source "$STATE_FILE"
}

cmd_launch() {
  mkdir -p "$STATE_DIR"
  if [[ -f "$STATE_FILE" ]]; then
    # shellcheck disable=SC1090
    source "$STATE_FILE"
    if [[ -n "${PID:-}" ]] && kill -0 "$PID" 2>/dev/null; then
      echo "launch: already running pid=$PID url=$BASE_URL" >&2
      echo "$BASE_URL"
      exit 0
    fi
  fi

  local base_url="${DATABASE_URL:-}"
  if [[ -z "$base_url" ]]; then
    if [[ -f "$ROOT/.env" ]]; then
      base_url="$(python3 -c '
import re,sys
text=open(sys.argv[1]).read()
m=re.search(r"^DATABASE_URL=(.*)$", text, re.M)
if not m:
  sys.exit(1)
v=m.group(1).strip().strip("\"'\''")
print(v)
' "$ROOT/.env")"
    fi
  fi
  if [[ -z "$base_url" ]]; then
    echo "launch: no DATABASE_URL in env or $ROOT/.env" >&2
    exit 1
  fi

  local host
  host="$(host_of "$base_url")"
  if [[ "$host" != "localhost" && "$host" != "127.0.0.1" ]]; then
    echo "launch: refusing non-local database host '$host'" >&2
    exit 1
  fi

  local run_id="${MI_CAJA_VERIFY_RUN:-$(date +%Y%m%d%H%M%S)}"
  local db_name="minimarket_verify_${run_id}"
  local verify_url
  verify_url="$(python3 -c '
import sys,urllib.parse
p=urllib.parse.urlparse(sys.argv[1])
new=p._replace(path="/" + sys.argv[2])
print(urllib.parse.urlunparse(new))
' "$base_url" "$db_name")"

  local port="${MI_CAJA_VERIFY_PORT:-$DEFAULT_PORT}"
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "launch: port $port is already in use; pick another with MI_CAJA_VERIFY_PORT" >&2
    exit 1
  fi

  createdb "$db_name"

  (
    cd "$ROOT"
    DATABASE_URL="$verify_url" pnpm exec prisma migrate deploy
    DATABASE_URL="$verify_url" pnpm db:seed -- --meses=1
  )

  local worktree="$STATE_DIR/worktree"
  if [[ -d "$worktree" ]]; then
    git -C "$ROOT" worktree remove --force "$worktree" 2>/dev/null || rm -rf "$worktree"
  fi
  git -C "$ROOT" worktree add --detach "$worktree" HEAD
  rm -rf "$worktree/node_modules"
  if ! cp -Rc "$ROOT/node_modules" "$worktree/node_modules" 2>/dev/null; then
    (cd "$worktree" && pnpm install --frozen-lockfile --offline)
  fi

  local secret
  secret="$(openssl rand -base64 32)"
  : >"$LOG_FILE"
  python3 "$ROOT/.cursor/skills/verify-mi-caja/scripts/daemonize-next.py" \
    "$worktree" "$verify_url" "$secret" "$port" "$LOG_FILE" "$STATE_DIR/next.pid"

  local ready=0
  local code=""
  local pid=""
  for _ in $(seq 1 90); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/login" || true)"
    if [[ "$code" == "200" ]]; then
      ready=1
      break
    fi
    sleep 1
  done
  if [[ "$ready" != 1 ]]; then
    echo "launch: timed out waiting for GET /login 200 (last=$code); see $LOG_FILE" >&2
    local stray
    stray="$(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null || true)"
    if [[ -n "$stray" ]]; then kill $stray 2>/dev/null || true; fi
    dropdb --if-exists "$db_name" || true
    git -C "$ROOT" worktree remove --force "$worktree" 2>/dev/null || true
    exit 1
  fi
  local listener
  listener="$(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null | head -1 || true)"
  if [[ -n "$listener" ]]; then
    pid="$listener"
  fi

  cat >"$STATE_FILE" <<EOF
PID=$pid
PORT=$port
BASE_URL=http://127.0.0.1:$port
DATABASE_URL=$verify_url
DB_NAME=$db_name
AUTH_SECRET=$secret
RUN_ID=$run_id
WORKTREE=$worktree
ADMIN_EMAIL=admin@ejemplo.com
ADMIN_PASSWORD=admin123
CAJERO_EMAIL=cajero@ejemplo.com
CAJERO_PASSWORD=cajero123
EOF

  echo "http://127.0.0.1:$port"
}

cmd_doctor() {
  load_state
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "doctor: pid $PID is not running" >&2
    exit 1
  fi
  local listener
  listener="$(lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null | head -1 || true)"
  if [[ "$listener" != "$PID" && -n "$listener" ]]; then
    # next may spawn a child; accept if our pid is an ancestor
    local ok=0
    local p="$listener"
    for _ in $(seq 1 8); do
      if [[ "$p" == "$PID" ]]; then ok=1; break; fi
      p="$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')"
      [[ -z "$p" || "$p" == "1" ]] && break
    done
    if [[ "$ok" != 1 ]]; then
      echo "doctor: port $PORT is owned by pid $listener, not this run ($PID)" >&2
      exit 1
    fi
  fi
  local host
  host="$(host_of "$DATABASE_URL")"
  if [[ "$host" != "localhost" && "$host" != "127.0.0.1" ]]; then
    echo "doctor: database host is $host, expected localhost" >&2
    exit 1
  fi
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/login" || true)"
  if [[ "$code" != "200" ]]; then
    echo "doctor: GET $BASE_URL/login returned $code" >&2
    exit 1
  fi
  echo "ok pid=$PID url=$BASE_URL db=$DB_NAME login=$code"
}

cmd_cleanup() {
  if [[ ! -f "$STATE_FILE" ]]; then
    echo "cleanup: nothing to tear down"
    exit 0
  fi
  # shellcheck disable=SC1090
  source "$STATE_FILE"
  if [[ -n "${PID:-}" ]] && kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null || true
    for _ in $(seq 1 20); do
      kill -0 "$PID" 2>/dev/null || break
      sleep 0.2
    done
    if kill -0 "$PID" 2>/dev/null; then
      kill -9 "$PID" 2>/dev/null || true
    fi
  fi
  if [[ -n "${DB_NAME:-}" ]]; then
    dropdb --if-exists "$DB_NAME" || true
  fi
  if [[ -n "${WORKTREE:-}" ]]; then
    git -C "$ROOT" worktree remove --force "$WORKTREE" 2>/dev/null || rm -rf "$WORKTREE"
  fi
  rm -f "$STATE_FILE"
  echo "cleanup: instance gone; evidence files were not deleted"
}

case "${1:-}" in
  launch) cmd_launch ;;
  doctor) cmd_doctor ;;
  cleanup) cmd_cleanup ;;
  *)
    echo "usage: $0 launch|doctor|cleanup" >&2
    exit 2
    ;;
esac
