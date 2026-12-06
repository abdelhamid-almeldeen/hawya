#!/usr/bin/env bash
#
# Local verification helper. Runs the same checks as CI, in order.
# Usage: ./scripts/verify.sh
set -euo pipefail

echo "==> format:check"
npm run format:check

echo "==> lint"
npm run lint

echo "==> typecheck"
npm run typecheck

echo "==> test"
npm run test

echo "==> build"
npm run build

echo "All checks passed."
