# Imperium Business Intelligence Ltd

Data & business intelligence consultancy website for Imperium Business Intelligence Ltd.

## Stack

- Static HTML/CSS/JS — zero dependencies, zero build step
- Deployed via Vercel
- Domain: imperium-bi.co.uk (managed via names.co.uk)

## Deploy

`.github/workflows/ci.yml` checks every PR into `main` (typecheck, lint, unit tests, dependency audit,
build). A merge to `main` is deployed by the same workflow: it builds production on the self-hosted
runner (`vercel pull --environment=production`, `vercel build --prod`), uploads it with
`vercel deploy --prebuilt`, gives it the domain once it is ready, checks the live site and puts the
previous build back if that check fails. A commit whose tree already passed on its PR skips the checks.

Vercel's own Git build of `main` is off (`git.deploymentEnabled` in `vercel.json`), so nothing is built
on Vercel. To deploy by hand, run the workflow from the Actions tab on `main`.

## Local Preview

Just open `index.html` in a browser.
