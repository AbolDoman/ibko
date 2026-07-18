#!/bin/sh
set -e

# The Postgres service is gated behind a Compose healthcheck, so by the time
# this runs the database is already accepting connections.

echo "==> Running database migrations"
node node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js

if [ "${RUN_SEED:-true}" = "true" ]; then
  echo "==> Seeding sample data (set RUN_SEED=false to skip)"
  node dist/database/seeds/run-seed.js
fi

echo "==> Starting API"
exec node dist/main.js
