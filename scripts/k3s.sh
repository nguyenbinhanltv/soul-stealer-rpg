#!/usr/bin/env bash
# Deploys the game to a k3s cluster.
#
#   scripts/k3s.sh kubeconfig <file | -> [--server https://<address>:6443]
#                              add the cluster to this computer's kubeconfig as context "k3s";
#                              --server replaces the loopback address in k3s's own file
#   scripts/k3s.sh deploy [commit]   roll out the image CI built for a commit (default: HEAD),
#                              check it, and go back to the previous one if the check fails
#   scripts/k3s.sh rollback    return to the previous version
#   scripts/k3s.sh status      what is running
#   scripts/k3s.sh check       check the running version, inside the cluster and on the domain
#
# Commands use the context "k3s", or the only one there is, never just the selected one.
# KUBE_CONTEXT names another context, and KUBECONFIG another file than ~/.kube/config.
set -euo pipefail

APP=soul-stealer-rpg
NAMESPACE=soul-stealer-rpg
DOMAIN=soul-stealer.alandev.io.vn
REPOSITORY=nguyenbinhanltv/soul-stealer-rpg
CONFIG="${KUBECONFIG:-$HOME/.kube/config}"
CONTEXT="${KUBE_CONTEXT:-k3s}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

say() { printf '%s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
usage() { sed -n '2,14p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }

TEMP=''
FORWARD=''
cleanup() {
  if [ -n "$FORWARD" ]; then kill "$FORWARD" 2>/dev/null || true; fi
  if [ -n "$TEMP" ]; then rm -rf "$TEMP"; fi
}
trap cleanup EXIT

command -v kubectl >/dev/null || die 'kubectl is not installed'
case "$CONFIG" in *:*) die "KUBECONFIG lists several files. Set it to the one to use, for example KUBECONFIG=${CONFIG%%:*}" ;; esac

cluster() { kubectl --kubeconfig "$CONFIG" --context "$CONTEXT" "$@"; }
kube() { cluster --request-timeout=20s "$@"; }
need_access() {
  local names
  names="$(kubectl --kubeconfig "$CONFIG" config get-contexts -o name 2>/dev/null || true)"
  if printf '%s\n' "$names" | grep -Fxq -- "$CONTEXT"; then return 0; fi
  [ -n "$names" ] || die "$CONFIG holds no cluster. Run: bash scripts/k3s.sh kubeconfig <file>"
  if [ -n "${KUBE_CONTEXT:-}" ] || [ "$(printf '%s\n' "$names" | wc -l)" -gt 1 ]; then
    die "$CONFIG has no context named $CONTEXT. Set KUBE_CONTEXT to one of: $(printf '%s' "$names" | tr '\n' ' ')"
  fi
  CONTEXT="$names"
}

# --- Cluster access ---------------------------------------------------------------

store_kubeconfig() {
  local source='' given='' server='' selected=''
  while [ $# -gt 0 ]; do
    case "$1" in
      --server) [ $# -ge 2 ] || die '--server needs an address'; given="$2"; shift 2 ;;
      -) source='-'; shift ;;
      -*) die "unknown option $1" ;;
      *) source="$1"; shift ;;
    esac
  done
  [ -n "$source" ] || die 'give the kubeconfig file, or - to read it from standard input'
  [ "$source" = - ] || [ -f "$source" ] || die "no such file: $source"
  case "$given" in '' | https://*) ;; *) die '--server must start with https://' ;; esac

  umask 077
  TEMP="$(mktemp -d)"
  if [ "$source" = - ]; then source="$TEMP/input"; cat >"$source"; fi
  kubectl --kubeconfig "$source" config view --minify --flatten -o json >"$TEMP/picked" 2>/dev/null ||
    die 'this is not a kubeconfig with a current context'

  # k3s calls everything "default", which would collide with other clusters in the same file.
  server="$(node -e '
    const { readFileSync, writeFileSync } = require("node:fs");
    const [from, to, name, server] = process.argv.slice(1);
    const config = JSON.parse(readFileSync(from, "utf8"));
    const [cluster, user, context] = [config.clusters[0], config.users[0], config.contexts[0]];
    cluster.name = user.name = context.name = context.context.cluster = context.context.user = config["current-context"] = name;
    if (server) cluster.cluster.server = server;
    writeFileSync(to, JSON.stringify(config));
    console.log(cluster.cluster.server);
  ' "$TEMP/picked" "$TEMP/config" "$CONTEXT" "$given")"
  # k3s also writes its own loopback address, which means this computer once the file is copied here.
  # Given on purpose, as for an SSH tunnel, it is fine.
  case "$given|$server" in
    "|"*//127.0.0.1:* | "|"*//localhost:* | "|"*//0.0.0.0:* | "|"*//\[::1\]:*)
      die "this kubeconfig points to $server, which is this computer. Add --server https://<address of the k3s server>:6443" ;;
  esac

  # Tested before it is stored, so a mistyped address cannot replace access that works.
  CONFIG="$TEMP/config" check_access

  mkdir -p "$(dirname "$CONFIG")"
  if [ -s "$CONFIG" ]; then
    selected="$(kubectl --kubeconfig "$CONFIG" config current-context 2>/dev/null || true)"
    cp -p "$CONFIG" "$CONFIG.backup"
    # The first file wins, so this also updates an older entry of the same name.
    KUBECONFIG="$TEMP/config:$CONFIG" kubectl config view --flatten >"$TEMP/merged"
    if [ -n "$selected" ]; then kubectl --kubeconfig "$TEMP/merged" config use-context "$selected" >/dev/null; fi
  else
    kubectl --kubeconfig "$TEMP/config" config view --flatten >"$TEMP/merged"
  fi
  mv "$TEMP/merged" "$CONFIG"
  chmod 600 "$CONFIG"
  say "ok   stored in $CONFIG as context $CONTEXT, readable only by you"
  if [ -n "$selected" ] && [ "$selected" != "$CONTEXT" ]; then say "     kubectl still uses $selected by default. To switch: kubectl config use-context $CONTEXT"; fi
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
  # Called directly, so that $! is kubectl itself and not a shell around it.
  kubectl --kubeconfig "$CONFIG" --context "$CONTEXT" -n "$NAMESPACE" port-forward "service/$APP" "$port:80" >"$log" 2>&1 &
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
  say "     Its DNS record must lead to the cluster, and a new certificate takes a minute or two:"
  kube -n "$NAMESPACE" get certificate 2>/dev/null | sed 's/^/     /' || true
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

# Changes only when the deployment itself does, not when the same version is applied again.
revision() { kube -n "$NAMESPACE" get deployment "$APP" -o 'jsonpath={.metadata.annotations.deployment\.kubernetes\.io/revision}' 2>/dev/null || true; }

wait_ready() { cluster -n "$NAMESPACE" rollout status "deployment/$APP" --timeout=180s; }

deploy() {
  local commit before
  commit="$(git -C "$ROOT" rev-parse --verify "${1:-HEAD}^{commit}")" || die "unknown commit ${1:-HEAD}"
  need_access
  check_access
  image_exists "$commit"
  before="$(revision)"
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
  if [ -n "$before" ] && [ "$(revision)" = "$before" ]; then
    die "version ${commit:0:12} was already deployed and nothing was changed, but it failed its check"
  fi
  if [ -n "$before" ]; then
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
