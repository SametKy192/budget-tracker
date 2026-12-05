#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "Node.js 22.5+ required: https://nodejs.org"; exit 1; }

[ -d server/node_modules ] || (cd server && npm install)
[ -d client/node_modules ] || (cd client && npm install)

(cd server && npm run dev) &
API=$!
(cd client && npm run dev) &
WEB=$!
trap 'kill $API $WEB 2>/dev/null' EXIT INT TERM

echo "App: http://localhost:5173  (Ctrl+C to stop)"
wait
