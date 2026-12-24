#!/bin/bash
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null || [[ "$(command -v node)" == */ChatGPT.app/* ]]; then
  export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
fi
node prepare.mjs
exec node node_modules/vite/bin/vite.js --host 127.0.0.1
