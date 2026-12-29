#!/usr/bin/env bash
# Offline CLI example: idea JSON -> preview package (no API key needed).
set -euo pipefail
cd "$(dirname "$0")/../.."
pnpm --silent generate -- --json examples/architecture.json --preview
