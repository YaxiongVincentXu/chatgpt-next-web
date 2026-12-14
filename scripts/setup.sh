#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if ! node -e 'process.exit(process.versions.node.split(".")[0] === "24" ? 0 : 1)'; then
  echo "Install Node.js 24 and npm first." >&2
  exit 1
fi
npm ci
npm run build
exec npm start
