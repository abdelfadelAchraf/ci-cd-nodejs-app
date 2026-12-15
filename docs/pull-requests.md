# Dayboard pull requests

These branches build on each other. Review in order. When publishing the full stack, use the base shown below. After each merge, check that the next PR targets main and contains only its own changes. Merge commits preserve the shared history.

## 1. Add persistent issue tracking

`feat/issue-tracker` into `main`

The API stores issues in SQLite and validates titles, notes, priorities and workflow states. A health endpoint checks database availability. Run `npm test` to exercise creation, updates, deletion, invalid input and a restart with persisted data.

## 2. Add a searchable Kanban board

`feat/kanban-board` into `feat/issue-tracker`

The board groups issues by status. Users can create an issue in a column, edit it to change status, search by title, notes or ID, and filter by priority. Check the completion counter after moving an issue and refreshing the page.

## 3. Run API and browser tests in GitHub Actions

`ci/dayboard-checks` into `feat/kanban-board`

The workflow tests the API on Node 24 and 26. Playwright exercises creation, filtering, completion and deletion at mobile and desktop widths using isolated in-memory databases. Inspect both matrix runs and the browser job before merging.

## 4. Deliver the tested container through GitHub Actions

`cd/dayboard-delivery` into `ci/dayboard-checks`

Build a non-root container, recreate it with the same volume and verify that a saved issue survives. On main, publish the tested image to GHCR using the full commit SHA. Optional private staging restores the previous image if the replacement fails its health check. Confirm publishing is skipped on PRs and inspect the package tag after merge.
