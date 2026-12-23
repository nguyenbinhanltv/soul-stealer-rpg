#!/usr/bin/env bash
# Builds the game, checks it and serves it on this computer. For the cluster, see scripts/k3s.sh.
#
#   scripts/deploy.sh [--port N]         docker when its daemon answers, otherwise local
#   scripts/deploy.sh local [--port N]   build into releases/<time>/ and serve it with vite preview
#   scripts/deploy.sh docker [--port N]  build an image, try it on a spare port, replace the container
#   scripts/deploy.sh rollback           return to the previous release (run it again to undo that)
#   scripts/deploy.sh status             what is running
#   scripts/deploy.sh stop               stop it
#   scripts/deploy.sh verify             run every check and print one line for each
#
# The port is 8080 unless given. If a new release fails its health check, the one that
# was running comes back by itself. The last five releases are kept.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
APP=soul-stealer-rpg
KEEP=5
STATE=.deploy
VITE="$ROOT/node_modules/vite/bin/vite.js"
PLATFORM="${DOCKER_DEFAULT_PLATFORM:-linux/amd64}"

say() { printf '%s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
usage() { sed -n '2,13p' "$ROOT/scripts/deploy.sh" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }

# Each mode remembers its own current and previous release and port.
MODE=''
remember() { mkdir -p "$STATE/$MODE"; printf '%s\n' "$2" >"$STATE/$MODE/$1"; }
recall() { cat "$STATE/$MODE/$1" 2>/dev/null || true; }

# --- Cleaning up ------------------------------------------------------------------

UNPROVEN=''   # a new release that has not passed its check
SWITCHING=''  # set while the running release is being replaced
COMEBACK=''   # the release to bring back if that fails

# Runs on every exit, so a failed check and Ctrl-C are undone the same way.
finish() {
  local code=$?
  trap - EXIT
  trap '' INT TERM
  set +e
  if [ -n "$SWITCHING" ]; then
    "${MODE}_stop"
    if [ -n "$COMEBACK" ]; then
      say "Bringing back release $COMEBACK." >&2
      "${MODE}_start" "$COMEBACK" "$(recall port)"
      healthy "http://localhost:$(recall port)" || say "error: release $COMEBACK does not work either" >&2
    fi
  fi
  if [ -n "$UNPROVEN" ]; then "${MODE}_discard" "$UNPROVEN"; fi
  exit "$code"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# --- Local: releases/<time>/ behind vite preview ------------------------------------

local_build() {
  [ -f "$VITE" ] || die 'the project packages are missing. Run: bash scripts/setup.sh'
  pnpm typecheck
  pnpm build --outDir "releases/$1"
}

local_start() {
  mkdir -p "$STATE/local"
  set -m # gives the server its own process group, so a Ctrl-C meant for this script does not reach it
  nohup node "$VITE" preview --outDir "releases/$1" --port "$2" --strictPort </dev/null >"$STATE/local/server.log" 2>&1 &
  set +m
  printf '%s\n' "$!" >"$STATE/local/pid"
  disown
}

# The command is compared too: after a restart the same number can belong to another program.
local_running() {
  local pid
  pid="$(cat "$STATE/local/pid" 2>/dev/null)" && ps -ww -o command= -p "$pid" | grep -qF "$VITE preview"
}

local_stop() {
  local_running || return 0
  local pid
  pid="$(cat "$STATE/local/pid")"
  kill "$pid"
  for _ in $(seq 50); do kill -0 "$pid" 2>/dev/null || return 0; sleep 0.1; done
  kill -9 "$pid"
}

local_list() { ls releases | grep -E '^[0-9]{8}-[0-9]{6}$'; }
local_discard() { rm -rf "releases/${1:?}"; }

# --- Docker: one container, one image per release --------------------------------------

# The label marks what this script made, so nothing else is ever stopped or removed.
docker_run() {
  local role="$1" publish="$2" id="$3"
  shift 3
  local limits=(--platform "$PLATFORM" --read-only --user 101:101 --cap-drop ALL --security-opt no-new-privileges)
  # A candidate must not touch the real leaderboard.
  local data=(--tmpfs /data:uid=101,gid=101)
  if [ "$role" = web ]; then data=(-v "$APP-board:/data"); fi
  docker run -d --name "$APP-$role" --label "$APP=$role" -p "$publish" "$@" "${limits[@]}" --tmpfs /tmp "$APP:$id" >/dev/null
  # In the network of the first, as in a pod.
  docker run -d --name "$APP-$role-board" --label "$APP=$role" --network "container:$APP-$role" "$@" "${limits[@]}" "${data[@]}" "$APP:$id-board" >/dev/null
}

docker_remove() {
  local container
  docker ps -aq --filter "label=$APP=$1" | while read -r container; do docker rm -f "$container" >/dev/null; done
}

docker_build() {
  docker build --platform "$PLATFORM" --target board --tag "$APP:$1-board" .
  docker build --platform "$PLATFORM" --target web --tag "$APP:$1" .
  docker_remove candidate
  docker_run candidate 127.0.0.1::8080 "$1"
  if ! healthy "http://$(docker port "$APP-candidate" 8080/tcp | head -1)"; then
    docker logs --tail 20 "$APP-candidate" >&2 || true
    die "release $1 failed its health check; nothing was replaced"
  fi
  docker_remove candidate
}

docker_start() { docker_run web "$2:8080" "$1" --restart unless-stopped; }
docker_running() { [ -n "$(docker ps -q --filter "label=$APP=web" 2>/dev/null)" ]; }
docker_stop() { docker_remove web; }
docker_list() { docker images "$APP" --format '{{.Tag}}' | grep -E '^[0-9]{8}-[0-9]{6}$'; }
docker_discard() {
  docker_remove candidate
  docker rmi "$APP:$1" "$APP:$1-board" >/dev/null 2>&1 || true
}

# --- Releases ----------------------------------------------------------------------------

port_taken() { (: <"/dev/tcp/localhost/$1") 2>/dev/null; }

# Refuses a port that is taken, unless the release about to be replaced is what holds it.
need_port() {
  if port_taken "$1" && ! { "${MODE}_running" && [ "$(recall port)" = "$1" ]; }; then
    die "port $1 is used by another program. Choose one with --port, or see what it is: lsof -nP -iTCP:$1 -sTCP:LISTEN"
  fi
}

# Waits for an answer, then lets the shared health check judge it.
healthy() {
  local tries=0
  until curl -s -m 2 -o /dev/null "$1"; do
    tries=$((tries + 1))
    if [ "$tries" -ge 30 ]; then say "FAIL nothing answers on $1" >&2; return 1; fi
    sleep 0.5
  done
  if [ "$MODE" = local ]; then set -- "$1" --preview; fi
  node scripts/verify/http.mjs "$@"
}

switch_to() {
  local id="$1" port="$2" old
  old="$(recall current)"
  if "${MODE}_running"; then COMEBACK="$old"; fi
  SWITCHING=yes
  "${MODE}_stop"
  "${MODE}_start" "$id" "$port"
  healthy "http://localhost:$port" || die "release $id failed its health check"
  SWITCHING=''
  if [ -n "$old" ]; then remember previous "$old"; fi
  remember current "$id"
  remember port "$port"
  printf '%s\n' "$MODE" >"$STATE/mode"
  if [ "$MODE" = local ]; then ln -sfn "$id" releases/current; fi
}

deploy() {
  local mode="$1" port="$2" other id
  other="$(cat "$STATE/mode" 2>/dev/null || true)"
  if [ -n "$other" ] && [ "$other" != "$mode" ] && "${other}_running"; then
    die "the $other release is still running. Stop it first: bash scripts/deploy.sh stop"
  fi
  MODE="$mode"
  need_port "$port"

  id="$(date +%Y%m%d-%H%M%S)"
  UNPROVEN="$id"
  "${MODE}_build" "$id"
  switch_to "$id" "$port"
  UNPROVEN=''

  "${MODE}_list" | sort -r | tail -n "+$((KEEP + 1))" | while read -r id; do
    case "$id" in "$(recall current)" | "$(recall previous)") ;; *) "${MODE}_discard" "$id" ;; esac
  done
  status
}

last_mode() { MODE="$(cat "$STATE/mode" 2>/dev/null)" || die 'nothing has been deployed from this folder yet'; }

rollback() {
  last_mode
  local id
  id="$(recall previous)"
  [ -n "$id" ] || die 'there is no previous release'
  need_port "$(recall port)"
  switch_to "$id" "$(recall port)"
  status
}

status() {
  last_mode
  if "${MODE}_running"; then
    say "running  $MODE release $(recall current) on http://localhost:$(recall port)"
  else
    say "stopped  $MODE release $(recall current)"
  fi
  say "previous $(recall previous | grep . || echo none)"
}

stop() {
  last_mode
  "${MODE}_stop"
  status
}

# --- Every check -----------------------------------------------------------------------------

verify() {
  local step log start failed=0
  mkdir -p "$STATE"
  for step in typecheck test assets:check build verify:web; do
    log="$STATE/verify-${step/:/-}.log"
    start=$SECONDS
    if pnpm "$step" >"$log" 2>&1; then
      say "ok   $step ($((SECONDS - start)) s)"
      continue
    fi
    failed=1
    say "FAIL $step ($((SECONDS - start)) s), full output in $log"
    tail -n 25 "$log" | sed 's/^/     /'
    if [ "$step" = build ]; then say 'skip verify:web, because there is no new build to open'; break; fi
  done
  return "$failed"
}

# --- Command line --------------------------------------------------------------------------------

COMMAND=''
PORT=''
while [ $# -gt 0 ]; do
  case "$1" in
    --port) PORT="${2:-}"; [[ "$PORT" =~ ^[1-9][0-9]{0,4}$ ]] && [ "$PORT" -le 65535 ] || die '--port needs a number from 1 to 65535'; shift 2 ;;
    -h | --help | help) usage ;;
    local | docker | rollback | status | stop | verify) [ -z "$COMMAND" ] || usage 2; COMMAND="$1"; shift ;;
    *) usage 2 ;;
  esac
done
if [ -z "$COMMAND" ]; then
  if docker info >/dev/null 2>&1; then COMMAND=docker; else COMMAND=local; fi
  say "Using $COMMAND mode."
fi

case "$COMMAND" in
  local) deploy local "${PORT:-8080}" ;;
  docker)
    docker info >/dev/null 2>&1 || die 'no Docker daemon answers. Start Docker, or run: bash scripts/deploy.sh local'
    deploy docker "${PORT:-8080}" ;;
  *)
    [ -z "$PORT" ] || die "--port only goes with local and docker"
    "$COMMAND" ;;
esac
