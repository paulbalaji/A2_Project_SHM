#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p dist
install -m 644 index.html site.css site.js share.js physics.mjs favicon.svg preview.png _headers dist/
