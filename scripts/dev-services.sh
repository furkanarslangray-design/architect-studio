#!/usr/bin/env bash
# Start (or stop) the real services the integration suites need.
#
# Rootless podman, fixed ports, real images: PostgreSQL 17 and VersityGW (an
# S3-compatible gateway that verifies SigV4 and presigned expiry). No mock is
# started here; the suites talk to these services with test data.
#
#   ./scripts/dev-services.sh          start, wait until both answer, print exports
#   ./scripts/dev-services.sh --down   stop and remove both containers

set -euo pipefail

PG_NAME=architect-pg
S3_NAME=architect-s3
PG_PORT=55432
S3_PORT=59000
PG_USER=architect
PG_PASSWORD=architect
PG_DB=architect
S3_DATA="${TMPDIR:-/tmp}/architect-s3"

if ! command -v podman >/dev/null 2>&1; then
  echo "podman is not installed. Install it, or start the same two containers with docker." >&2
  exit 1
fi

if [[ "${1:-}" == "--down" ]]; then
  podman rm -f "$PG_NAME" "$S3_NAME" >/dev/null 2>&1 || true
  echo "stopped $PG_NAME and $S3_NAME"
  exit 0
fi

# Reuse a running container instead of failing on a duplicate name.
for name in "$PG_NAME" "$S3_NAME"; do
  if podman container exists "$name"; then
    if [[ "$(podman inspect -f '{{.State.Running}}' "$name")" == "true" ]]; then
      echo "$name already runs"
    else
      podman rm -f "$name" >/dev/null
    fi
  fi
done

if ! podman container exists "$PG_NAME"; then
  podman run --rm -d --name "$PG_NAME" \
    -p "$PG_PORT:5432" \
    -e POSTGRES_USER="$PG_USER" -e POSTGRES_PASSWORD="$PG_PASSWORD" -e POSTGRES_DB="$PG_DB" \
    postgres:17-alpine >/dev/null
fi

if ! podman container exists "$S3_NAME"; then
  mkdir -p "$S3_DATA"
  podman run --rm -d --name "$S3_NAME" \
    -p "$S3_PORT:7070" -v "$S3_DATA:/data:Z" \
    -e ROOT_ACCESS_KEY="$PG_USER" -e ROOT_SECRET_ACCESS_KEY=architect123 \
    versity/versitygw:latest --port :7070 posix /data >/dev/null
fi

echo "waiting for PostgreSQL on :$PG_PORT"
for _ in $(seq 1 60); do
  if podman exec "$PG_NAME" pg_isready -U "$PG_USER" -d "$PG_DB" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
if ! podman exec "$PG_NAME" pg_isready -U "$PG_USER" -d "$PG_DB" >/dev/null 2>&1; then
  echo "PostgreSQL did not become ready" >&2
  podman logs "$PG_NAME" >&2 || true
  exit 1
fi

echo "waiting for object storage on :$S3_PORT"
for _ in $(seq 1 60); do
  # Any HTTP answer means the listener is up; `/` answers 403 to an anonymous request.
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "http://127.0.0.1:$S3_PORT/" || true)
  if [[ "$code" != "000" ]]; then
    break
  fi
  sleep 1
done
if [[ "${code:-000}" == "000" ]]; then
  echo "object storage did not become ready" >&2
  podman logs "$S3_NAME" >&2 || true
  exit 1
fi

cat <<EOF

Services are up. Apply the schema once, then export these lines and run the suites:

  export DATABASE_URL="postgres://$PG_USER:$PG_PASSWORD@127.0.0.1:$PG_PORT/$PG_DB"
  export APP_DATABASE_URL="postgres://architect_app:architect@127.0.0.1:$PG_PORT/$PG_DB"
  export TEST_DATABASE_URL="\$DATABASE_URL"
  export TEST_S3_ENDPOINT="http://127.0.0.1:$S3_PORT"
  export TEST_S3_BUCKET="architect-packages"
  export TEST_S3_ACCESS_KEY_ID="$PG_USER"
  export TEST_S3_SECRET_ACCESS_KEY="architect123"
  export TEST_S3_REGION="us-east-1"

  pnpm db:migrate
  pnpm db:app-role
  pnpm test

Stop them with: ./scripts/dev-services.sh --down
EOF
