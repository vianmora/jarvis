#!/bin/sh
# Start Jarvis from this folder on Linux or macOS (the equivalent of start-dev.bat).
# Keys and notes stay in this folder. Stop with Ctrl+C.
cd "$(dirname -- "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo
  echo " Node.js is not installed. Get the LTS version from https://nodejs.org, then run this file again."
  echo
  exit 1
fi

# Give the server two seconds to start before opening the window.
(sleep 2; sh ./jarvis.sh --window) &

exec node server.js
