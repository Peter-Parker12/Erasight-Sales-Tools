#!/bin/sh
# Create or update the SQLite schema, then start the app.
set -e
npx prisma db push --skip-generate
exec npx next start -p "${PORT:-3000}"
