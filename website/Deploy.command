#!/bin/bash
# Double-click to put the site on Cloudflare. Works from a copy outside iCloud so iCloud doesn't sync thousands of files.
cd "$(dirname "$0")" || exit 1
command -v npx >/dev/null || export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v npx >/dev/null; then echo "This needs Node.js. Get the LTS version from nodejs.org, install it, then double-click this again."; read -r -p "Press Return to close."; exit 1; fi
W="$HOME/dev/deluxe-power-site"; mkdir -p "$W" && rsync -a --exclude node_modules --exclude .wrangler ./ "$W/" && cd "$W" && npm install --no-fund --no-audit && node deploy.mjs
read -r -p "Press Return to close."
