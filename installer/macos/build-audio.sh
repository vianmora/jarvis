#!/bin/sh
# Build jarvis-audio, the small macOS program that records meetings (mic and computer sound), for Apple silicon and Intel.
#   sh installer/macos/build-audio.sh <output file>
# Needs the Xcode command line tools (xcode-select --install). Exits with 3 when they are missing.
set -eu

OUT=${1:?Usage: sh installer/macos/build-audio.sh <output file>}
SRC="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)/jarvis-audio.swift"
# Checked with xcode-select: calling swiftc without the tools opens macOS's "install the tools" window.
if ! xcode-select -p >/dev/null 2>&1; then
  echo "swiftc not found: install the Xcode command line tools (xcode-select --install)." >&2
  exit 3
fi
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
for arch in arm64 x86_64; do
  xcrun swiftc -O -swift-version 5 -target "$arch-apple-macos12.0" "$SRC" -o "$TMP/jarvis-audio-$arch"
done
mkdir -p "$(dirname "$OUT")"
lipo -create "$TMP/jarvis-audio-arm64" "$TMP/jarvis-audio-x86_64" -output "$OUT"
# Apple silicon refuses to run unsigned code: an ad-hoc signature is enough here.
codesign --force --sign - "$OUT"
chmod 755 "$OUT"
