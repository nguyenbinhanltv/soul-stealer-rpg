#!/usr/bin/env bash
# Moves the game on the k3s cluster from one version to another, through Argo CD.
#
# Argo CD runs whatever the branch `deploy` holds. CI points that branch at every version of main
# it has built, so a push is normally all a deployment takes. This script does the rest:
#
#   scripts/k3s.sh deploy [commit]   run the image CI built for a commit (default: HEAD), check it,
#                              and go back to the previous one if the check fails
#   scripts/k3s.sh rollback    return to the previous version, until the next push to main; stops while
#                              the market holds what that version may not know, unless --held is added
#   scripts/k3s.sh status      what is running
#   scripts/k3s.sh check       check the running version, inside the cluster and on the domain
#   scripts/k3s.sh release <commit>  only point the branch at a commit's image; CI uses this
#   scripts/k3s.sh google <file>  open the sign-in with the client file from the Google console;
#                              with --off it is hidden again, and whoever is linked cannot sign in anew
#   scripts/k3s.sh receipts <new | leaked | off>
#                              make or change the key that signs what a run in the Tower is worth. After
#                              `new` the key before is still believed, after `leaked` it is not
#   scripts/k3s.sh kubeconfig <file | -> [--server https://<address>:6443]
#                              add the cluster to this computer's kubeconfig as context "k3s";
#                              --server replaces the loopback address in k3s's own file
#
# Commands use the context "k3s", or the only one there is, never just the selected one.
# KUBE_CONTEXT names another context, and KUBECONFIG another file than ~/.kube/config.
set -euo pipefail

APP=soul-stealer-rpg
NAMESPACE=indie-game-libraries
BRANCH=deploy
DOMAIN=soul-stealer.alandev.io.vn
REPOSITORY=nguyenbinhanltv/soul-stealer-rpg
CONFIG="${KUBECONFIG:-$HOME/.kube/config}"
CONTEXT="${KUBE_CONTEXT:-k3s}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

say() { printf '%s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
usage() { sed -n '2,24p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }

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
  [ "$(kube auth can-i patch applications.argoproj.io -n argocd 2>/dev/null || true)" = yes ] || die 'this account may not manage applications in Argo CD'
  say 'ok   may manage applications in Argo CD'
}

# --- Checks -----------------------------------------------------------------------

# Every version brings its own check. Earlier releases may have fewer models or no world.
own_check() {
  local commit
  commit="$(kube -n "$NAMESPACE" get deployment "$APP" -o 'jsonpath={.spec.template.spec.containers[0].image}' | sed 's/.*://')"
  TEMP="${TEMP:-$(mktemp -d)}"
  if git -C "$ROOT" archive "$commit" scripts/verify/http.mjs scripts/assets/contract.json 2>/dev/null | tar -x -C "$TEMP" 2>/dev/null; then
    CHECK="$TEMP/scripts/verify/http.mjs"
  else
    CHECK="$ROOT/scripts/verify/http.mjs"
  fi
}

CHECK=''
has_world() {
  local image
  image="$(kube -n "$NAMESPACE" get deployment "$APP-world" --ignore-not-found -o 'jsonpath={.spec.template.spec.containers[0].image}')" || return 2
  [ -n "$image" ]
}

check_service() {
  local port log
  own_check
  port="$(node -e 'const s=require("node:net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')"
  log="$(mktemp)"
  # Called directly, so that $! is kubectl itself and not a shell around it.
  kubectl --kubeconfig "$CONFIG" --context "$CONTEXT" -n "$NAMESPACE" port-forward "service/$APP" "$port:80" >"$log" 2>&1 &
  FORWARD=$!
  for _ in $(seq 1 30); do grep -q Forwarding "$log" && break; sleep 0.5; done
  rm -f "$log"
  local result=0
  node "$CHECK" "http://127.0.0.1:$port" || result=1
  kill "$FORWARD" 2>/dev/null || true
  wait "$FORWARD" 2>/dev/null || true
  FORWARD=''
  if has_world; then
    kube -n "$NAMESPACE" rollout status deployment/"$APP-world" --timeout=15s || return 1
  elif [ "$?" != 1 ]; then
    return 1
  fi
  return $result
}

# Reports only: DNS and certificates live outside the cluster, so they never undo a rollout.
check_domain() {
  local scheme code
  if has_world; then
    curl -fsS --max-time 20 "https://$DOMAIN/world/session" | node -e '
      const s = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
      if (s.name !== null || s.invite !== true || !Number.isSafeInteger(s.v) || s.v < 1) process.exit(1);
      console.log("ok   world session, invite required, protocol " + s.v);
    ' || return 1
  elif [ "$?" != 1 ]; then
    return 1
  fi
  for scheme in https http; do
    code="$(curl -s -o /dev/null -m 15 -w '%{http_code}' "$scheme://$DOMAIN/healthz" || true)"
    if [ "$code" = 200 ]; then say "ok   $scheme://$DOMAIN is live"; return 0; fi
    say "     $scheme://$DOMAIN does not answer yet (HTTP $code)"
  done
  say "     Its DNS record must lead to the cluster, and a new certificate takes a minute or two:"
  kube -n "$NAMESPACE" get certificate 2>/dev/null | sed 's/^/     /' || true
  return 1
}

# --- Images -------------------------------------------------------------------------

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

# --- The branch Argo CD follows ------------------------------------------------------

TIP=''
fetch_branch() {
  TIP="$(git -C "$ROOT" ls-remote origin "refs/heads/$BRANCH" | cut -f1)"
  if [ -n "$TIP" ]; then git -C "$ROOT" fetch -q origin "refs/heads/$BRANCH"; fi
}

# Adds a commit with the given files. The branch is public, so it never takes the identity of this computer.
push_tree() {
  local commit name="${GIT_AUTHOR_NAME:-nguyenbinhanltv}"
  local email="${GIT_AUTHOR_EMAIL:-57626557+nguyenbinhanltv@users.noreply.github.com}"
  commit="$(GIT_AUTHOR_NAME="$name" GIT_AUTHOR_EMAIL="$email" GIT_COMMITTER_NAME="$name" GIT_COMMITTER_EMAIL="$email" \
    git -C "$ROOT" commit-tree "$1" ${TIP:+-p "$TIP"} -m "$2")"
  git -C "$ROOT" push -q origin "$commit:refs/heads/$BRANCH"
  TIP="$commit"
}

# Leaves the branch alone when it already holds this version.
release() {
  local commit="$1" manifest tree
  image_exists "$commit"
  # The manifest of that very commit: an older version may consist of fewer parts.
  manifest="$(git -C "$ROOT" show "$commit:deploy/k3s/app.yaml" | sed "s/IMAGE_TAG/$commit/")"
  case "$manifest" in *"namespace: $NAMESPACE"*) ;; *) die "version ${commit:0:12} belongs to another namespace than $NAMESPACE" ;; esac
  case "$manifest" in *"$commit-board"*) image_exists "$commit-board" ;; esac
  case "$manifest" in *"$commit-world"*) image_exists "$commit-world" ;; esac
  case "$manifest" in *"/$APP:$commit"*) ;; *) die 'deploy/k3s/app.yaml has no IMAGE_TAG to replace' ;; esac
  tree="$(printf '100644 blob %s\t%s.yaml\n' "$(printf '%s\n' "$manifest" | git -C "$ROOT" hash-object -w --stdin)" "$APP" | git -C "$ROOT" mktree)"
  fetch_branch
  if [ -n "$TIP" ] && [ "$(git -C "$ROOT" rev-parse "$TIP^{tree}")" = "$tree" ]; then
    say "ok   branch $BRANCH already holds version ${commit:0:12}"
    return 0
  fi
  push_tree "$tree" "Deploy $commit"
  say "ok   branch $BRANCH now holds version ${commit:0:12}"
}

# --- Releases -----------------------------------------------------------------------

need_application() {
  kube -n argocd get applications.argoproj.io "$APP" >/dev/null 2>&1 ||
    die "Argo CD does not know this game yet. Run: kubectl apply -f deploy/k3s/argocd-application.yaml"
}

# Waits until Argo CD runs the tip of the branch.
follow() {
  local state='' last='' failing=0
  kube -n argocd annotate applications.argoproj.io "$APP" argocd.argoproj.io/refresh=normal --overwrite >/dev/null
  for _ in $(seq 1 100); do
    state="$(kube -n argocd get applications.argoproj.io "$APP" -o 'jsonpath={.status.sync.revision} {.status.sync.status} {.status.health.status}' 2>/dev/null || true)"
    if [ "$state" = "$TIP Synced Healthy" ]; then say "ok   Argo CD: ${state#* }"; return 0; fi
    if [ "$state" != "$last" ]; then say "     Argo CD: ${state#* }"; last="$state"; fi
    # The state of the version before can linger for a moment, so one look is not enough.
    case "$state" in "$TIP Synced Degraded") failing=$((failing + 1)) ;; *) failing=0 ;; esac
    [ "$failing" -lt 5 ] || break
    sleep 3
  done
  kube -n argocd get application "$APP" -o 'jsonpath={.status.operationState.message}{"\n"}' >&2 || true
  kube -n "$NAMESPACE" get pods -l "app=$APP" >&2 || true
  return 1
}

deploy() {
  local commit before
  commit="$(git -C "$ROOT" rev-parse --verify "${1:-HEAD}^{commit}")" || die "unknown commit ${1:-HEAD}"
  need_access
  check_access
  need_application
  fetch_branch
  before="$TIP"
  release "$commit"
  if follow && check_service; then
    say "ok   version ${commit:0:12} is running"
    check_domain || true
    return 0
  fi
  if [ "$TIP" = "$before" ]; then
    die "version ${commit:0:12} was already deployed and nothing was changed, but it failed its check"
  fi
  if [ -n "$before" ]; then
    say 'The new version failed its check. Returning to the previous one.' >&2
    push_tree "$(git -C "$ROOT" rev-parse "$before^{tree}")" "Return from $commit"
    follow || true
  fi
  die "version ${commit:0:12} was not deployed"
}

# An older version may not know how to give back what open lots and trades hold, so somebody has to look first.
check_held() {
  local pod held result=0
  has_world || result=$?
  if [ "$result" = 1 ]; then return 0; fi
  pod="$(kube -n "$NAMESPACE" get pods -l "cnpg.io/cluster=$APP-db,cnpg.io/instanceRole=primary" -o 'jsonpath={.items[0].metadata.name}' 2>/dev/null || true)"
  held="$([ -z "$pod" ] || kube -n "$NAMESPACE" exec -i "$pod" -c postgres -- \
    env PGOPTIONS='-c default_transaction_read_only=on' psql -X -q -At -v ON_ERROR_STOP=1 honkiem 2>/dev/null <<'SQL' || true
SELECT to_regclass('world_hall') IS NOT NULL AS hall \gset
\if :hall
SELECT coalesce(jsonb_array_length(state->'exchange'->'sales'),0)||' lots, '||
  coalesce(jsonb_array_length(state->'exchange'->'deals'),0)||' trades' FROM world_hall WHERE slot=1;
\else
SELECT '0 lots, 0 trades';
\endif
SQL
)"
  if [ "$held" = '0 lots, 0 trades' ]; then return 0; fi
  say "The market holds: ${held:-unknown, the database did not answer}"
  [ "${1:-}" = --held ] || die 'close or settle them first (docs/mmorpg/operations.md), or add --held to go back anyway'
}

rollback() {
  local tree
  need_access
  need_application
  check_held "${1:-}"
  fetch_branch
  tree="$(git -C "$ROOT" rev-parse -q --verify "${TIP:-none}~1^{tree}")" || die 'there is no previous version'
  push_tree "$tree" 'Return to the previous version'
  follow
  check_service
  status
}

# --- Sign-in ------------------------------------------------------------------------

# The secret goes from the file to the cluster through a pipe: not into the arguments of a program, not onto the screen.
google() {
  local file="${1:-}" name="$APP-world-google"
  if [ "$file" != --off ]; then
    [ -f "$file" ] || die 'give the JSON file that the Google console offers after making the client'
    TEMP="$(mktemp -d)"
    (umask 077; node -e '
      const { readFileSync } = require("node:fs");
      const [file, name, back] = process.argv.slice(1);
      const stop = (why) => { console.error("error: " + why); process.exit(1); };
      let web;
      try { ({ web } = JSON.parse(readFileSync(file, "utf8"))); } catch { stop("this is not a JSON file"); }
      if (!web) stop("this client is not of the type Web application");
      if (!/\.apps\.googleusercontent\.com$/.test(web.client_id ?? "") || !web.client_secret) stop("the client id or its secret is missing");
      // Google shows the secret only once, so this file stays the right one when the address is added later.
      if (!web.redirect_uris?.includes(back)) console.error("     This file was made without the address below. Add it to the authorized redirect URIs of the client. The file stays valid.\n     " + back);
      const data = { WORLD_OIDC_CLIENT_ID: web.client_id, WORLD_OIDC_SECRET: web.client_secret };
      console.log(JSON.stringify({ apiVersion: "v1", kind: "Secret", metadata: { name }, stringData: data }));
    ' "$file" "$name" "https://$DOMAIN/world/identity/return" >"$TEMP/secret") || exit 1
  fi
  need_access
  has_world || die 'this release has no open world'
  if [ "$file" = --off ]; then
    kube -n "$NAMESPACE" delete secret "$name" --ignore-not-found
  else
    # Server-side, so that the secret is not copied into an annotation.
    kube -n "$NAMESPACE" apply --server-side --force-conflicts -f - <"$TEMP/secret" >/dev/null
    say "ok   stored the client in the secret $name. Delete the file you downloaded"
  fi
  kube -n "$NAMESPACE" rollout restart deployment/"$APP-world"
  kube --request-timeout=0 -n "$NAMESPACE" rollout status deployment/"$APP-world" --timeout=180s
  curl -fsS --retry 5 --retry-all-errors --max-time 20 "https://$DOMAIN/world/session" | node -e '
    const s = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    console.log(s.provider ? "ok   players can sign in with " + s.provider : "     sign-in is hidden");
  '
}

# --- Receipts -----------------------------------------------------------------------

# The board signs with one half, the world checks with the other (server/receipt.ts). The half that signs goes from its
# maker to the cluster through a file that is gone at the end: not into the arguments of a program, not onto the screen.
receipts() {
  local order="$1" signs="$APP-receipt" checks="$APP-world-receipts" before=''
  need_access
  has_world || die 'this release has no open world'
  if [ "$order" = off ]; then
    kube -n "$NAMESPACE" delete secret "$signs" "$checks" --ignore-not-found
  else
    if [ "$order" = new ]; then
      before="$(kube -n "$NAMESPACE" get secret "$checks" --ignore-not-found -o 'jsonpath={.data.WORLD_RECEIPT_KEYS}')"
    fi
    TEMP="$(mktemp -d)"
    (umask 077; node -e '
      const { generateKeyPairSync } = require("node:crypto");
      const { writeFileSync } = require("node:fs");
      const [dir, signs, checks, before] = process.argv.slice(1);
      const { privateKey, publicKey } = generateKeyPairSync("ed25519");
      const secret = (name, key, value) =>
        writeFileSync(dir + "/" + name, JSON.stringify({ apiVersion: "v1", kind: "Secret", metadata: { name }, stringData: { [key]: value } }), { mode: 0o600 });
      // One key before this one is enough. Whoever brings a receipt from an older one is sent to the board for another.
      const [last] = Buffer.from(before, "base64").toString().split(",");
      secret(checks, "WORLD_RECEIPT_KEYS", [publicKey.export({ type: "spki", format: "der" }).toString("base64"), last].filter(Boolean).join(","));
      secret(signs, "RECEIPT_KEY", privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"));
    ' "$TEMP" "$signs" "$checks" "$before") || die 'could not make the keys'
    # The world first, so that it knows the key before anything is signed with it.
    kube -n "$NAMESPACE" apply --server-side --force-conflicts -f - <"$TEMP/$checks" >/dev/null
    kube -n "$NAMESPACE" apply --server-side --force-conflicts -f - <"$TEMP/$signs" >/dev/null
    rm -f "$TEMP/$signs"
  fi
  for each in "$APP-world" "$APP"; do
    kube -n "$NAMESPACE" rollout restart deployment/"$each"
    kube --request-timeout=0 -n "$NAMESPACE" rollout status deployment/"$each" --timeout=180s
  done
  curl -fsS --retry 5 --retry-all-errors --max-time 20 "https://$DOMAIN/api/healthz" | node -e '
    const { receipts } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    console.log(receipts ? "ok   the board signs with the key " + receipts : "     the board signs nothing");
  '
}

status() {
  need_access
  kube -n argocd get applications.argoproj.io "$APP"
  kube -n "$NAMESPACE" get deployment,pods,service,ingress -l "app in ($APP,$APP-world)" -o wide
  if has_world; then kube -n "$NAMESPACE" get clusters.postgresql.cnpg.io "$APP-db"; fi
}

case "${1:-}" in
  kubeconfig) shift; store_kubeconfig "$@" ;;
  deploy) shift; deploy "$@" ;;
  rollback) shift; rollback "$@" ;;
  release) [ $# -eq 2 ] || usage 2; release "$2" ;;
  google) [ $# -eq 2 ] || usage 2; google "$2" ;;
  receipts) case "$#${2:-}" in 2new | 2leaked | 2off) receipts "$2" ;; *) usage 2 ;; esac ;;
  status) status ;;
  check) need_access; check_service; check_domain ;;
  -h|--help|help) usage ;;
  *) usage 2 ;;
esac
