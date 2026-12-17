#!/usr/bin/env bash
# Imperium site pre-push checks, run by the shared kit:
#
#   C:\Apps\1_Shared_App_Tools\ci-runner-kit\prepush.sh C:\Apps\2_Webpages\imperium-bi-site
#
# The checks of .github/workflows/ci.yml that finish in a few minutes: typecheck, lint, the unit tests, the
# dependency audit and the production build the deploy job will run. Stops at the first failure.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

step() { printf '\n== %s\n' "$1"; }

step "vendored analytics matches the shared library"
pnpm check:shared

step "typecheck"
pnpm typecheck

step "lint"
pnpm lint

step "unit tests"
pnpm test

step "dependency audit"
pnpm audit --audit-level=high

step "production build"
pnpm build
