#!/bin/sh
# Container entrypoint: migrate as the owner, then serve as the app role.
#
# `predeploy.mjs` is a no-op when DATABASE_URL is unset, so the CI image smoke
# test and a local `docker run` without a database still start the server.
set -eu

if [ -n "${DATABASE_URL:-}" ]; then
  node predeploy.mjs
fi

exec node dist/server.js
