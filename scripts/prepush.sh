#!/usr/bin/env bash
# Imperium site pre-push checks, run by the shared kit:
#
#   C:\Apps\1_Shared_App_Tools\ci-runner-kit\prepush.sh C:\Apps\2_Webpages\imperium-bi-site
#
# The repo has no GitHub workflows: Vercel builds every push to main. So this is the whole gate before a
# push: typecheck, lint, the unit tests and the production build Vercel will run. Stops at the first failure.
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

step "production build"
pnpm build
