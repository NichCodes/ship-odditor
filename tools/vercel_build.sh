#!/usr/bin/env bash
# Vercel's build command (vercel.json). Branches are built here, on Vercel, as private preview deployments: fetch the
# latest upstream data and build docs/, the same way GitHub Actions does. Production is built and smoke-tested by
# GitHub Actions (.github/workflows/deploy.yml), which runs `vercel build` with SHIP_PREBUILT=1 so the tested docs/
# is deployed as it is.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${SHIP_PREBUILT:-}" = 1 ]; then
  [ -f docs/version.json ] || { echo "SHIP_PREBUILT=1 but docs/ isn't built" >&2; exit 1; }
  echo "docs/ already built and tested; deploying it as it is"
  exit 0
fi
command -v python3 >/dev/null || { echo "python3 is missing from this build image" >&2; exit 1; }
bash tools/update_data.sh
