# Dayboard

[![Dayboard CI/CD](https://github.com/abdelfadelAchraf/ci-cd-nodejs-app/actions/workflows/dayboard.yml/badge.svg?branch=main)](https://github.com/abdelfadelAchraf/ci-cd-nodejs-app/actions/workflows/dayboard.yml)

A personal issue tracker built with Node.js, SQLite and vanilla JavaScript. Track a bug from backlog to completion, keep reproduction notes, and filter the board by priority.

## Run locally

Use Node.js 24 or newer and npm.

```sh
npm ci
npm test
npm start
```

Open [Dayboard](http://127.0.0.1:3000). Create a high-priority issue, open its card, change the status to Done and reload. The board keeps issues in `data/issues.sqlite`. Set `DATA_DIR`, `HOST` or `PORT` to override the defaults.

Dayboard is designed for a single user. Anyone with network access can read and modify the board. Keep it on loopback until authentication is added.

## Code formatting

Run `npm run format` to apply the shared Prettier rules, then review the diff before committing.
Run `npm run format:check` to check files without changing them.

The [Formatting workflow](.github/workflows/format.yml) checks pull requests and pushes to main independently of the test and delivery jobs. It covers JavaScript, HTML, CSS, JSON, YAML and Markdown. Git normalizes text files to LF across platforms. The npm lockfile is excluded from formatting.

## How delivery works

```mermaid
flowchart LR
  A[API tests on Node 24 and 26] --> C[Docker build and persistence test]
  B[Playwright mobile and desktop] --> C
  C -->|main only| D[Publish tested image to GHCR]
  D -->|optional private runner| E[Staging health check]
  E -->|failure| F[Restore previous image]
```

[GitHub Actions](.github/workflows/dayboard.yml) runs on pull requests, pushes to main and manual dispatch. The container job writes an issue and replaces the container using the same volume. A failed check blocks publication. Only the publish job requests package write access. Each image is tagged with the full Git SHA.

To demonstrate the gate, change an expected status in a test on a temporary PR branch. Inspect the failed test and skipped container job, then restore the assertion and push again. Require the API, browser and container checks in the main branch rules after their first run.

### Run browser checks locally

```sh
npm install --no-save --package-lock=false @playwright/test@1.56.1
npx playwright install chromium
npm run test:e2e
```

### Run with Docker

```sh
docker build -t dayboard:local .
docker run --rm -p 127.0.0.1:3000:3000 -v dayboard-data:/data dayboard:local
```

After a successful main run, the published image is `ghcr.io/abdelfadelachraf/ci-cd-nodejs-app:<full-commit-sha>`. Use it in place of `dayboard:local` after authenticating to GHCR if the package is private.

### Optional private staging

For a private repository, configure a dedicated Linux x64 runner with the `dayboard` label, Bash, Docker and curl 7.71 or later. Reserve port 3000, container name `dayboard` and volume `dayboard-data`. Restrict the staging environment to main and set the repository variable `STAGING_ENABLED` to `true`. Public repositories skip this job.

The [deployment script](scripts/deploy.sh) pulls the image before stopping the previous container. It checks `/health` after replacement and attempts to restore the previous image on failure. For manual rollback, run `bash scripts/deploy.sh ghcr.io/abdelfadelachraf/ci-cd-nodejs-app:PREVIOUS_SHA` with the previous full SHA on the authenticated host. Image rollback preserves the volume. Back up the database before schema changes.

## HTTP endpoints

| Method | Path             | Purpose                     |
| ------ | ---------------- | --------------------------- |
| GET    | /health          | Check database availability |
| GET    | /api/issues      | List newest issues first    |
| POST   | /api/issues      | Create an issue             |
| PUT    | /api/issues/{id} | Replace an issue            |
| DELETE | /api/issues/{id} | Delete an issue             |

Send JSON with a required title of up to 120 characters, optional notes up to 1,000 characters, priority (Low, Medium or High) and status (Backlog, In progress or Done). Omitted fields default to empty notes, Medium and Backlog.

See the [branch and review guide](docs/pull-requests.md) for the four changes that built Dayboard.
