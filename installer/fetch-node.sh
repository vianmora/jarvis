#!/bin/sh
# Download the Node.js runtime pinned in node-runtime.txt, check its SHA-256, and keep only what Jarvis needs.
#   sh installer/fetch-node.sh <platform> <folder>
# <platform>: auto (this computer), darwin-arm64, darwin-x64, linux-x64 or linux-arm64.
# The folder receives "node" (the program) and "LICENSE" (Node.js's license, which must ship with it).
set -eu

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PIN="$HERE/node-runtime.txt"
PLATFORM=${1:?platform}
DEST=${2:?folder}

if [ "$PLATFORM" = auto ]; then
  case "$(uname -s)" in Darwin) os=darwin ;; Linux) os=linux ;; *) echo "No Node.js runtime for $(uname -s)." >&2; exit 1 ;; esac
  case "$(uname -m)" in x86_64|amd64) arch=x64 ;; arm64|aarch64) arch=arm64 ;; *) echo "No Node.js runtime for the $(uname -m) processor." >&2; exit 1 ;; esac
  PLATFORM="$os-$arch"
fi

VERSION=$(grep -v '^#' "$PIN" | head -n 1 | tr -d '\r ')
NAME="node-$VERSION-$PLATFORM"
FILE="$NAME.tar.gz"
SUM=$(grep " $FILE\$" "$PIN" | tr -d '\r' | cut -d ' ' -f 1)
[ -n "$SUM" ] || { echo "No checksum for $FILE in $PIN." >&2; exit 1; }

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT INT TERM
URL="https://nodejs.org/dist/$VERSION/$FILE"
echo "Downloading Node.js $VERSION ($PLATFORM)…"
if command -v curl >/dev/null 2>&1; then
  curl -fsSL --retry 3 -o "$TMP/$FILE" "$URL"
elif command -v wget >/dev/null 2>&1; then
  wget -q -O "$TMP/$FILE" "$URL"
else
  echo "Can't download Node.js: neither curl nor wget is installed." >&2; exit 1
fi

if command -v sha256sum >/dev/null 2>&1; then GOT=$(sha256sum "$TMP/$FILE" | cut -d ' ' -f 1)
else GOT=$(shasum -a 256 "$TMP/$FILE" | cut -d ' ' -f 1)
fi
if [ "$GOT" != "$SUM" ]; then
  echo "The Node.js download is damaged or was tampered with (checksum mismatch). Nothing was installed. Try again later." >&2
  exit 1
fi

tar -xzf "$TMP/$FILE" -C "$TMP" "$NAME/bin/node" "$NAME/LICENSE"
mkdir -p "$DEST"
rm -f "$DEST/node"
mv "$TMP/$NAME/bin/node" "$DEST/node"
mv "$TMP/$NAME/LICENSE" "$DEST/LICENSE"
chmod 755 "$DEST/node"
echo "Node.js $VERSION is ready in $DEST"
