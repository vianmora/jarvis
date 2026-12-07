#!/bin/sh
# Jarvis launcher for Linux and macOS (Windows uses Jarvis.exe).
#   jarvis.sh               start the engine if needed, then open the Jarvis window
#   jarvis.sh --background  start the engine only (used when the computer starts)
#   jarvis.sh --window      open the window only (the engine must already run)
#   jarvis.sh --toggle      turn hands-free mode on or off (bind it to a keyboard shortcut)
#   jarvis.sh --stop        stop the engine
# Without JARVIS_DATA, keys and notes are kept next to this script (dev mode, like start-dev.bat).
set -u

APP_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PORT=${JARVIS_PORT:-47821}
URL="http://localhost:$PORT"
NODE=${JARVIS_NODE:-node}
DATA_DIR=${JARVIS_DATA:-$APP_DIR}
case "$(uname -s)" in
  Darwin) OS=mac; STATE_DEFAULT="$HOME/Library/Application Support/Jarvis" ;;
  *) OS=linux; STATE_DEFAULT="${XDG_STATE_HOME:-$HOME/.local/state}/jarvis" ;;
esac
STATE_DIR=${JARVIS_STATE:-$STATE_DEFAULT}
PROFILE_DIR="$STATE_DIR/browser"
PID_FILE="$STATE_DIR/server.pid"
LOG_FILE="$DATA_DIR/jarvis.log"

say() { printf '%s\n' "$*" >&2; }

notify() {
  say "$1"
  if [ "$OS" = mac ]; then
    osascript -e "display dialog \"$1\" with title \"Jarvis\" buttons {\"OK\"} default button 1" >/dev/null 2>&1 || true
  elif command -v notify-send >/dev/null 2>&1; then
    notify-send "Jarvis" "$1" >/dev/null 2>&1 || true
  fi
}

port_open() {
  "$NODE" -e "require('net').connect($PORT,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))" >/dev/null 2>&1
}

check_node() {
  if ! command -v "$NODE" >/dev/null 2>&1; then
    notify "Jarvis needs Node.js 18 or later. Install the LTS version from https://nodejs.org, then start Jarvis again."
    exit 1
  fi
}

start_server() {
  port_open && return 0
  mkdir -p "$DATA_DIR" "$STATE_DIR"
  [ -f "$LOG_FILE" ] && [ "$(wc -c <"$LOG_FILE")" -gt 500000 ] && rm -f "$LOG_FILE"
  (cd "$APP_DIR" || exit 1; JARVIS_DATA="$DATA_DIR" JARVIS_PORT="$PORT" nohup "$NODE" server.js >>"$LOG_FILE" 2>&1 & echo $! >"$PID_FILE")
  i=0
  while [ $i -lt 50 ]; do
    port_open && return 0
    sleep 0.2
    i=$((i + 1))
  done
  notify "The Jarvis engine didn't start. Details are in $LOG_FILE"
  return 1
}

# Speech recognition only works in Google Chrome (and Microsoft Edge): Chromium builds lack Google's speech service.
find_browser() {
  if [ "$OS" = mac ]; then
    # On a Mac this prints the .app folder: open_window starts it through LaunchServices.
    for app in "Google Chrome" "Microsoft Edge" "Chromium"; do
      for root in "/Applications" "$HOME/Applications"; do
        [ -x "$root/$app.app/Contents/MacOS/$app" ] && { printf '%s\n' "$root/$app.app"; return 0; }
      done
    done
    # installed somewhere else (another folder, another name): ask Spotlight by bundle id
    for id in com.google.Chrome com.microsoft.edgemac org.chromium.Chromium; do
      found=$(mdfind "kMDItemCFBundleIdentifier == '$id'" 2>/dev/null | head -n 1)
      [ -n "$found" ] && [ -d "$found" ] && { printf '%s\n' "$found"; return 0; }
    done
  else
    for b in google-chrome google-chrome-stable microsoft-edge microsoft-edge-stable chromium chromium-browser; do
      command -v "$b" >/dev/null 2>&1 && { command -v "$b"; return 0; }
    done
    if command -v flatpak >/dev/null 2>&1 && flatpak info com.google.Chrome >/dev/null 2>&1; then
      printf '%s\n' "flatpak:com.google.Chrome"; return 0
    fi
  fi
  return 1
}

open_window() {
  browser=$(find_browser) || {
    # Jarvis still opens (in the default browser, where its welcome screen explains what to do), but offer Chrome first.
    say "Google Chrome (or Microsoft Edge) wasn't found: opening Jarvis in your default browser. Voice needs Chrome: https://www.google.com/chrome/"
    if [ "$OS" = mac ]; then
      choice=$(osascript -e 'button returned of (display dialog "Jarvis needs Google Chrome (free) to hear you.\n\nInstall Chrome, then open Jarvis again." with title "Jarvis" buttons {"Later", "Download Chrome"} default button 2)' 2>/dev/null || true)
      [ "$choice" = "Download Chrome" ] && open "https://www.google.com/chrome/"
      open "$URL"
    else
      command -v notify-send >/dev/null 2>&1 && notify-send "Jarvis" "Jarvis needs Google Chrome (free) to hear you. Install Chrome, then open Jarvis again." >/dev/null 2>&1
      xdg-open "https://www.google.com/chrome/" >/dev/null 2>&1 &
      xdg-open "$URL" >/dev/null 2>&1 &
    fi
    return 0
  }
  case "$browser" in *[Cc]hromium*) say "Note: Chromium usually can't do speech recognition. Google Chrome is recommended." ;; esac
  mkdir -p "$PROFILE_DIR"
  # Same flags as the Windows launcher: an app window with its own profile, allowed to speak and listen in the background.
  set -- "--app=$URL" "--user-data-dir=$PROFILE_DIR" --no-first-run --no-default-browser-check --window-size=600,920 \
    --autoplay-policy=no-user-gesture-required \
    --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows
  mkdir -p "$DATA_DIR"
  printf '%s window: %s --app (profile %s)\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$browser" "$PROFILE_DIR" >>"$LOG_FILE" 2>/dev/null
  case "$browser" in
    flatpak:*) nohup flatpak run "${browser#flatpak:}" "$@" >/dev/null 2>&1 & ;;
    # macOS (#178): "open -n" always hands the flags to a Chrome of its own (the dedicated profile), even when
    # the person's usual Chrome is running; if Jarvis's Chrome already runs, it opens the app window there.
    *.app) open -n -a "$browser" --args "$@" >/dev/null 2>&1 || nohup "$browser/Contents/MacOS/$(basename "$browser" .app)" "$@" >/dev/null 2>&1 & ;;
    *) nohup "$browser" "$@" >/dev/null 2>&1 & ;;
  esac
}

hotkey() {
  "$NODE" -e "fetch('$URL/api/hotkey',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'$1'})}).then(r=>r.json()).then(j=>process.exit(j.clients?0:2),()=>process.exit(1))" >/dev/null 2>&1
}

stop_server() {
  if [ -f "$PID_FILE" ]; then
    kill "$(cat "$PID_FILE")" 2>/dev/null || true
    rm -f "$PID_FILE"
  fi
  port_open && say "Something else still answers on port $PORT." && return 1
  return 0
}

check_node
case "${1:-}" in
  --background) start_server ;;
  --window) open_window ;;
  --stop) stop_server ;;
  --toggle)
    start_server || exit 1
    # With no window open, the server replays the last hotkey to the window that opens next.
    hotkey handsfree-toggle || open_window
    ;;
  "") start_server && open_window ;;
  *) say "Usage: $0 [--background | --window | --toggle | --stop]"; exit 2 ;;
esac
