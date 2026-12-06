#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
export PATH="$PWD/node_modules/.bin:$PATH"
config=leaderboard/wrangler.jsonc
CI=1 wrangler d1 migrations apply DB --local --config "$config"
wrangler d1 execute DB --local --config "$config" --file leaderboard/seed-local.sql
wrangler dev --local --ip 127.0.0.1 --port 8787 --config "$config" \
  --var SITE_ORIGIN:http://127.0.0.1:5175 --var LOCAL_DEMO:1 &
worker=$!
trap 'kill "$worker" ${site:+"$site"} 2>/dev/null || true' EXIT
trap 'exit 130' INT TERM
vite --mode leaderboard-local --host 127.0.0.1 --port 5175 --strictPort &
site=$!
echo "Leaderboard demo: http://127.0.0.1:5175/leaderboard"
wait -n "$worker" "$site"
