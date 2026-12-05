#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/app"

command -v node >/dev/null || { echo "Node.js 22+ required: https://nodejs.org"; exit 1; }

[ -d node_modules ] || npm install

echo "Bütçe Takip: http://localhost:5173  (Ctrl+C to stop)"
npm run dev
