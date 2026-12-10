#!/bin/bash
set -euo pipefail

test -s dist/manifest.json
test -s dist/content.js
test -s dist/content.css
test -s dist/index.html

rm -f firefox.zip chrome.zip
(cd dist && zip -qr ../firefox.zip .)
zip -qr chrome.zip dist
