#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p engine app/lib/arm64-v8a
curl --fail --location --retry 2 'https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-android-arm64-universal.tar.gz' -o engine/android.tgz
echo 'ebb24051aa4a222b4daaf049b882ecf1163d370c128fe02316602643f4d5e426  engine/android.tgz' | sha256sum -c
tar xzf engine/android.tgz -C engine
cp engine/stockfish/stockfish-android-arm64-universal app/lib/arm64-v8a/libstockfish.so
