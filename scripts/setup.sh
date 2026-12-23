#!/usr/bin/env bash
#
# Toolchain setup. Safe to run again: every step checks first and installs only
# what is missing. Each check and action is appended to logs/setup.log.
#
#   scripts/setup.sh           check, then install whatever is missing
#   scripts/setup.sh --check   report only, change nothing (exit 1 if incomplete)
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_DIR="$ROOT/logs"
LOG="$LOG_DIR/setup.log"
mkdir -p "$LOG_DIR"

CHECK_ONLY=0
case "${1:-}" in
  "") ;;
  --check) CHECK_ONLY=1 ;;
  *) echo "usage: scripts/setup.sh [--check]" >&2; exit 2 ;;
esac

# Pinned Blender LTS build. The hash is the one published next to the download.
BLENDER_VERSION="5.2.6"
BLENDER_SERIES="5.2"
BLENDER_DMG="blender-${BLENDER_VERSION}-macos-arm64.dmg"
BLENDER_URL="https://download.blender.org/release/Blender${BLENDER_SERIES}/${BLENDER_DMG}"
BLENDER_SHA256="443a85db32d012141f7420a656f6eea6199a93e29fa32d306de087bb4b48abde"

MISSING=0
log()  { printf '%s  %-7s %s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$1" "$2" | tee -a "$LOG"; }
ok()   { log "ok" "$1"; }
miss() { log "missing" "$1"; MISSING=1; }
act()  { log "install" "$1"; }
die()  { log "error" "$1"; exit 1; }

log "start" "setup ($([ "$CHECK_ONLY" = 1 ] && echo check only || echo install missing)) on $(uname -sm)"

# --- Node.js ---------------------------------------------------------------
# Not installed automatically: which Node manager to use is a per-machine choice.
if command -v node >/dev/null 2>&1; then
  node -e '
    const [M, m] = process.versions.node.split(".").map(Number);
    process.exit((M === 20 && m >= 19) || (M === 22 && m >= 12) || M > 22 ? 0 : 1);
  ' || die "node $(node --version) is too old; this project needs 20.19+, or 22.12+"
  ok "node $(node --version) at $(command -v node)"
else
  die "node not found; install Node 22 LTS or newer from https://nodejs.org, then run this again"
fi

# --- pnpm --------------------------------------------------------------------
if command -v pnpm >/dev/null 2>&1; then
  ok "pnpm $(pnpm --version) at $(command -v pnpm)"
elif [ "$CHECK_ONLY" = 1 ]; then
  miss "pnpm"
elif command -v corepack >/dev/null 2>&1; then
  act "pnpm through corepack"
  corepack enable pnpm >>"$LOG" 2>&1 || die "corepack could not enable pnpm; see $LOG"
  ok "pnpm $(pnpm --version)"
else
  act "pnpm through npm"
  npm install --global pnpm@9 >>"$LOG" 2>&1 || die "npm could not install pnpm; see $LOG"
  ok "pnpm $(pnpm --version)"
fi

# --- Project packages (three, vite, playwright, gltf-transform, ...) ----------
if [ "$CHECK_ONLY" = 1 ]; then
  if [ -d "$ROOT/node_modules/three" ]; then ok "project packages"; else miss "project packages (pnpm install)"; fi
else
  frozen=""
  [ -f "$ROOT/pnpm-lock.yaml" ] && frozen="--frozen-lockfile"
  # shellcheck disable=SC2086
  (cd "$ROOT" && pnpm install $frozen) >>"$LOG" 2>&1 || die "pnpm install failed; see $LOG"
  ok "project packages up to date"
fi

# The asset pipeline uses the library; no global command line tool is needed.
GLTF_TRANSFORM="$ROOT/node_modules/@gltf-transform/core/package.json"
if [ -f "$GLTF_TRANSFORM" ]; then
  ok "glTF-Transform $(node -p 'require(process.argv[1]).version' "$GLTF_TRANSFORM")"
else
  miss "glTF-Transform (pnpm install)"
fi

# --- Blender -------------------------------------------------------------------
find_blender() { node "$ROOT/scripts/assets/find-blender.mjs" 2>/dev/null; }

install_blender() {
  [ "$(uname -s)" = Darwin ] && [ "$(uname -m)" = arm64 ] ||
    die "automatic Blender install covers Apple silicon only; install Blender ${BLENDER_SERIES} and set BLENDER_BIN"
  local dest="$HOME/Applications/Blender.app" tmp
  [ -e "$dest" ] && die "$dest exists but does not run; check it by hand, this script will not overwrite it"
  tmp="$(mktemp -d)"
  act "Blender ${BLENDER_VERSION}: $BLENDER_URL (346 MB)"
  if ! curl -fsSL --retry 3 -o "$tmp/$BLENDER_DMG" "$BLENDER_URL"; then
    rm -rf "$tmp"; die "Blender download failed"
  fi
  if ! echo "$BLENDER_SHA256  $tmp/$BLENDER_DMG" | shasum -a 256 -c - >>"$LOG" 2>&1; then
    rm -rf "$tmp"; die "Blender checksum does not match; nothing was installed"
  fi
  ok "Blender checksum matches"
  mkdir "$tmp/mnt"
  hdiutil attach -nobrowse -readonly -quiet -mountpoint "$tmp/mnt" "$tmp/$BLENDER_DMG" || die "could not open $BLENDER_DMG"
  mkdir -p "$HOME/Applications"
  local copied=0
  ditto "$tmp/mnt/Blender.app" "$dest" && copied=1
  hdiutil detach -quiet "$tmp/mnt" || true
  rm -rf "$tmp"
  [ "$copied" = 1 ] || die "could not copy Blender.app to $dest"
  codesign --verify --strict "$dest" >>"$LOG" 2>&1 || die "Blender.app failed its code signature check"
  ok "Blender installed at $dest"
}

setup_blender() {
  local bin
  if bin="$(find_blender)"; then
    ok "$("$bin" --version 2>/dev/null | head -1) at $bin"
  elif [ "$CHECK_ONLY" = 1 ]; then
    miss "Blender"
  else
    install_blender
    bin="$(find_blender)" || die "Blender was installed but does not run"
    ok "$("$bin" --version 2>/dev/null | head -1) at $bin"
  fi
}

# --- Playwright Chromium ----------------------------------------------------------
chromium_ready() {
  (cd "$ROOT" && node -e '
    const { chromium } = require("playwright");
    process.exit(require("fs").existsSync(chromium.executablePath()) ? 0 : 1);
  ') >/dev/null 2>&1
}

setup_chromium() {
  if chromium_ready; then
    ok "Playwright Chromium"
  elif [ "$CHECK_ONLY" = 1 ]; then
    miss "Playwright Chromium"
  else
    act "Playwright Chromium"
    (cd "$ROOT" && pnpm exec playwright install chromium) >>"$LOG" 2>&1 || die "Chromium install failed; see $LOG"
    chromium_ready || die "Chromium was installed but cannot be found"
    ok "Playwright Chromium"
  fi
}

if [ "$CHECK_ONLY" = 1 ]; then
  setup_blender
  setup_chromium
else
  # Two independent downloads, so run them side by side.
  setup_blender & blender_pid=$!
  setup_chromium & chromium_pid=$!
  failed=0
  wait "$blender_pid" || failed=1
  wait "$chromium_pid" || failed=1
  [ "$failed" = 0 ] || die "setup did not finish"
fi

if [ "$MISSING" = 1 ]; then
  log "done" "something is missing; run scripts/setup.sh to install it"
  exit 1
fi
log "done" "toolchain ready"
