# ApiWatchdog

Catches breaking API changes between your microservices before they hit production, then writes and opens the fixes for you — powered by Claude.

## Why this exists

One team ships a schema change to their service, and a handful of other teams find out when their build breaks — or worse, when it breaks in prod. Someone then has to figure out which repos actually depend on the field that moved, hand-write a nearly identical patch in each one, and open a PR per service. It's mechanical, repetitive work that scales linearly with the number of consumers, and it eats hours every time an API shifts even slightly.

## What it actually does

1. **Reads the shape change.** Give it the old and new response body for an endpoint; Claude decides whether the difference is actually breaking and produces a structured list of what moved.
2. **Walks the dependency graph.** `config/repos.json` records which services call which endpoints, so it knows exactly who's exposed.
3. **Finds the exposure.** It pulls each affected repo and searches for the specific fields that changed.
4. **Rewrites the affected lines.** Claude patches only what needs to change in each file — not a full rewrite.
5. **Opens the pull requests.** A branch, commit, and PR per affected repo. You still review and merge; it just removes the busywork before that step.

## Getting it running

```bash
npm install
cp .env.example .env
# fill in ANTHROPIC_API_KEY and GITHUB_TOKEN

npm run test        # one-repo walkthrough with mock data, no GitHub needed
npm run cross-repo   # full pipeline against config/repos.json
npm run dashboard    # browser UI on localhost:3000
```

Needs Node.js 18+, an Anthropic API key, and a GitHub token if you want it to open real PRs.

## A concrete example

Say an endpoint used to return:
```json
{ "userId": 1, "username": "john" }
```
and now returns:
```json
{ "user": { "id": 1, "name": "john" } }
```

ApiWatchdog flags `userId → user.id` and `username → user.name` as renames, tracks down every consumer file still reading `response.data.userId`, rewrites it to `response.data.user.id`, and opens a PR with the change in each repo that needed it.

## How the pieces fit together

```
┌─────────────────────────────────────────────────────────────────────┐
│                          ApiWatchdog Platform                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌─────────────────────┐    ┌─────────────────────┐                 │
│  │  multi-repo-manager │    │ cross-repo-analyzer │                 │
│  │                     │    │                     │                 │
│  │ • Clone/sync repos  │───▶│ • Detect changes    │                 │
│  │ • Build dep graph   │    │ • Find affected     │                 │
│  │ • Scan for usage    │    │ • Generate fixes    │                 │
│  │ • Manage workspace  │    │ • Orchestrate flow  │                 │
│  └─────────────────────┘    └─────────────────────┘                 │
│           │                           │                              │
│           ▼                           ▼                              │
│  ┌─────────────────────┐    ┌─────────────────────┐                 │
│  │    Config System    │    │  github-integration │                 │
│  │                     │    │                     │                 │
│  │ • config/repos.json │    │ • Create branches   │                 │
│  │ • Dependencies      │    │ • Apply fixes       │                 │
│  │ • API definitions   │    │ • Commit + open PRs │                 │
│  └─────────────────────┘    └─────────────────────┘                 │
│                                                                       │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                       analyzer.js (Claude)                       │ │
│  │  • Detects breaking changes between before/after response shapes│ │
│  │  • Generates patched source for each affected consumer file      │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                      Dashboard & API (dashboard/)                 │ │
│  │  • Express REST API   • Vanilla JS web UI   • Analysis history   │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ manages
            ┌─────────────────────────────────────────┐
            │         .apiwatchdog-workspace/          │
            │  ├── auth-service/     (provider)        │
            │  ├── user-service/     (consumer)        │
            │  └── order-service/    (consumer)        │
            └─────────────────────────────────────────┘
                                    │
                                    ▼ opens PRs in
                     GitHub repositories configured
                          in config/repos.json
```

Roughly, one run looks like: change comes in → dependency graph tells us who's affected → those repos get cloned or refreshed → each one is scanned for the fields in question → Claude drafts a fix per file → a branch and PR go out.

### Where the logic lives

- `lib/analyzer.js` — the Claude calls: change detection and fix generation
- `lib/multi-repo-manager.js` — cloning/pulling repos, building the dependency graph, scanning for field usage
- `lib/cross-repo-analyzer.js` — ties the above together into one run
- `lib/github-integration.js` — branches, commits, and PRs via Octokit
- `dashboard/` — the Express + vanilla-JS UI for triggering runs and browsing history

## Setting up your repos

`config/repos.json` is the source of truth for who provides what and who consumes it:

```json
{
  "repositories": [
    {
      "name": "auth-service",
      "url": "https://github.com/org/auth-service.git",
      "type": "provider",
      "apis": [{ "endpoint": "/verify", "method": "GET" }]
    },
    {
      "name": "user-service",
      "url": "https://github.com/org/user-service.git",
      "type": "consumer",
      "dependencies": [{ "service": "auth-service", "endpoint": "/verify" }]
    }
  ]
}
```

`npm run setup` will walk you through building this interactively instead of hand-editing JSON.

## Commands, in short

```bash
npm run test                    # mock demo, no GitHub required
npm run cross-repo              # dry run across configured repos
npm run cross-repo -- --apply   # same, but actually opens PRs
npm run dashboard                # web UI
npm run setup                    # interactive config builder
```

## Under the hood

- **AI:** Claude, for both the semantic diffing and the fix generation
- **Backend:** Node.js + Express, simple-git for repo operations
- **GitHub:** Octokit handles branches, commits, and PRs
- **Frontend:** plain JS, no build step

## Where this can go

Right now it's built for a handful of repos processed one at a time. Beyond that, the natural next steps are parallelizing the per-repo work, moving config and history into a real datastore, adding a job queue, and triggering runs from webhooks instead of the CLI/dashboard — none of which requires touching the core pipeline.

## Current state

Functional end to end: the demo, the cross-repo pipeline, and PR creation all work. Point `config/repos.json` at real repos and it'll do the rest.
