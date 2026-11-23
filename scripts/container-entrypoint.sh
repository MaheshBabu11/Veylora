#!/bin/sh
set -eu

DATABASE_URL="$(node scripts/container-database-url.mjs)"
export DATABASE_URL

node scripts/migrate.mjs
exec node server.js
