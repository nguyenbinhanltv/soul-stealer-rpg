#!/usr/bin/env bash
# Deploys the game to a k3s cluster.
#
#   scripts/k3s.sh kubeconfig <file | -> [--server https://<address>:6443]
#                              store cluster access for this app, outside the repository
#   scripts/k3s.sh deploy [commit]   roll out the image CI built for a commit (default: HEAD),
#                              check it, and go back to the previous one if the check fails
#   scripts/k3s.sh rollback    return to the previous version
#   scripts/k3s.sh status      what is running
#   scripts/k3s.sh check       check the running version, inside the cluster and on the domain
#
# Every command uses only ~/.kube/soul-stealer-rpg.yaml (or $SOUL_KUBECONFIG), never your default context.
set -euo pipefail

APP=soul-stealer-rpg
NAMESPACE=soul-stealer-rpg
DOMAIN=soul-stealer.alandev.io.vn
REPOSITORY=nguyenbinhanltv/soul-stealer-rpg
CONFIG="${SOUL_KUBECONFIG:-$HOME/.kube/soul-stealer-rpg.yaml}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

say() { printf '%s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
usage() { sed -n '2,12p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }

TEMP=''
FORWARD=''
cleanup() {
  if [ -n "$FORWARD" ]; then kill "$FORWARD" 2>/dev/null || true; fi
  if [ -n "$TEMP" ]; then rm -rf "$TEMP"; fi
}
trap cleanup EXIT

command -v kubectl >/dev/null || die 'kubectl is not installed'

kube() { kubectl --kubeconfig "$CONFIG" --request-timeout=20s "$@"; }
need_access() {
  [ -f "$CONFIG" ] || die "no cluster access yet. Run: bash scripts/k3s.sh kubeconfig <file> --server https://<address>:6443"
}

# --- Cluster access ---------------------------------------------------------------

store_kubeconfig() {
  local source='' server='' current cluster
  while [ $# -gt 0 ]; do
    case "$1" in
      --server) [ $# -ge 2 ] || die '--server needs an address'; server="$2"; shift 2 ;;
      -) source='-'; shift ;;
      -*) die "unknown option $1" ;;
      *) source="$1"; shift ;;
    esac
  done
  [ -n "$source" ] || die 'give the kubeconfig file, or - to read it from standard input'
  [ "$source" = - ] || [ -f "$source" ] || die "no such file: $source"

  umask 077
  mkdir -p "$(dirname "$CONFIG")"
  TEMP="$(mktemp -d)"
  cat -- "$source" >"$TEMP/config"
  kubectl --kubeconfig "$TEMP/config" config view --minify >/dev/null 2>&1 || die 'this is not a kubeconfig with a current context'

  current="$(kubectl --kubeconfig "$TEMP/config" config view --minify -o 'jsonpath={.clusters[0].cluster.server}')"
  cluster="$(kubectl --kubeconfig "$TEMP/config" config view --minify -o 'jsonpath={.clusters[0].name}')"
  if [ -n "$server" ]; then
    case "$server" in https://*) ;; *) die '--server must start with https://' ;; esac
    kubectl --kubeconfig "$TEMP/config" config set-cluster "$cluster" --server "$server" >/dev/null
  else
    server="$current"
    # k3s writes its own loopback address into the file, which means this computer once it is copied here.
    case "$server" in
      *//127.0.0.1:*|*//localhost:*|*//0.0.0.0:*|*//\[::1\]:*)
        die "this kubeconfig points to $server, which is this computer. Add --server https://<address of the k3s server>:6443" ;;
    esac
  fi
  # Tested before it is stored, so a mistyped address cannot replace access that works.
  CONFIG="$TEMP/config" check_access
  mv "$TEMP/config" "$CONFIG"
  chmod 600 "$CONFIG"
  say "ok   stored in $CONFIG, readable only by you"
}

check_access() {
  local answer
  if ! answer="$(kube get --raw /version 2>&1)"; then
    printf '%s\n' "$answer" | tail -1 >&2
    case "$answer" in
      *x509*) die 'the server certificate does not cover this address. On the k3s server add it as tls-san and restart k3s' ;;
      *Unauthorized*|*'must be logged in'*) die 'the server refused these credentials' ;;
      *) die 'the cluster does not answer. Check the address and that port 6443 is open to this computer' ;;
    esac
  fi
  say "ok   cluster answers: $(printf '%s' "$answer" | sed -n 's/.*"gitVersion": *"\([^"]*\)".*/\1/p')"
  [ "$(kube auth can-i create deployments.apps -n "$NAMESPACE" 2>/dev/null || true)" = yes ] || die "this account may not create deployments in namespace $NAMESPACE"
  say "ok   may deploy to namespace $NAMESPACE"
}

# --- Checks -----------------------------------------------------------------------

check_service() {
  local port log
  port="$(node -e 'const s=require("node:net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')"
  log="$(mktemp)"
  kubectl --kubeconfig "$CONFIG" -n "$NAMESPACE" port-forward "service/$APP" "$port:80" >"$log" 2>&1 &
  FORWARD=$!
  for _ in $(seq 1 30); do grep -q Forwarding "$log" && break; sleep 0.5; done
  rm -f "$log"
  local result=0
  node "$ROOT/scripts/verify/http.mjs" "http://127.0.0.1:$port" || result=1
  kill "$FORWARD" 2>/dev/null || true
  wait "$FORWARD" 2>/dev/null || true
  FORWARD=''
  return $result
}

# Reports only: DNS and certificates live outside the cluster, so they never undo a rollout.
check_domain() {
  local scheme code
  for scheme in https http; do
    code="$(curl -s -o /dev/null -m 15 -w '%{http_code}' "$scheme://$DOMAIN/healthz" || true)"
    if [ "$code" = 200 ]; then say "ok   $scheme://$DOMAIN is live"; return 0; fi
    say "     $scheme://$DOMAIN does not answer yet (HTTP $code)"
  done
  say "     Point $DOMAIN at one of these addresses:"
  kube -n "$NAMESPACE" get ingress "$APP" -o 'jsonpath={range .status.loadBalancer.ingress[*]}{"       "}{.ip}{.hostname}{"\n"}{end}'
  return 1
}

# --- Releases -----------------------------------------------------------------------

image_exists() {
  local token code
  token="$(curl -s -m 20 "https://ghcr.io/token?scope=repository:$REPOSITORY:pull" | sed -n 's/.*"token": *"\([^"]*\)".*/\1/p')"
  code="$(curl -s -o /dev/null -m 20 -w '%{http_code}' -H "Authorization: Bearer $token" \
    -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' \
    "https://ghcr.io/v2/$REPOSITORY/manifests/$1")"
  case "$code" in
    200) return 0 ;;
    401|403) die "the cluster cannot pull the image. Either no build has finished yet (https://github.com/$REPOSITORY/actions), or the package is still private: open https://github.com/users/${REPOSITORY%/*}/packages/container/${REPOSITORY#*/}/settings and make it public" ;;
    *) die "no image for commit $1 (HTTP $code). See whether the build finished: https://github.com/$REPOSITORY/actions" ;;
  esac
}

wait_ready() { kubectl --kubeconfig "$CONFIG" -n "$NAMESPACE" rollout status "deployment/$APP" --timeout=180s; }

deploy() {
  local commit had_previous=no
  commit="$(git -C "$ROOT" rev-parse --verify "${1:-HEAD}^{commit}")" || die "unknown commit ${1:-HEAD}"
  need_access
  check_access
  image_exists "$commit"
  if kube -n "$NAMESPACE" get deployment "$APP" >/dev/null 2>&1; then had_previous=yes; fi
  kube apply -f "$ROOT/deploy/k3s/namespace.yaml"
  TEMP="$(mktemp -d)"
  sed "s/IMAGE_TAG/$commit/" "$ROOT/deploy/k3s/app.yaml" >"$TEMP/app.yaml"
  # The cluster checks everything first, so a mistake cannot leave half of it applied.
  kube apply --dry-run=server -f "$TEMP/app.yaml" >/dev/null
  kube apply -f "$TEMP/app.yaml"
  if wait_ready && check_service; then
    say "ok   version ${commit:0:12} is running"
    check_domain || true
    return 0
  fi
  kube -n "$NAMESPACE" get pods -l "app=$APP" >&2 || true
  kube -n "$NAMESPACE" get events --sort-by=.lastTimestamp 2>/dev/null | tail -8 >&2 || true
  if [ "$had_previous" = yes ]; then
    say 'The new version failed its check. Returning to the previous one.' >&2
    kube -n "$NAMESPACE" rollout undo "deployment/$APP"
    wait_ready
  fi
  die "version ${commit:0:12} was not deployed"
}

rollback() {
  need_access
  kube -n "$NAMESPACE" rollout undo "deployment/$APP"
  wait_ready
  check_service
  status
}

status() {
  need_access
  kube -n "$NAMESPACE" get deployment,pods,service,ingress -o wide
}

case "${1:-}" in
  kubeconfig) shift; store_kubeconfig "$@" ;;
  deploy) shift; deploy "$@" ;;
  rollback) rollback ;;
  status) status ;;
  check) need_access; check_service; check_domain ;;
  -h|--help|help) usage ;;
  *) usage 2 ;;
esac
