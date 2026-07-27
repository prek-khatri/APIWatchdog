# ApiWatchdog

AI-powered cross-repo dependency manager

Automatically detects breaking changes across microservices, generates fixes, and creates PRs. Uses Claude to understand code semantically and fix dependencies before they break production.

## The Problem

When you change one microservice API, other services break. Engineers spend hours tracking affected services, writing similar fixes across repos, and coordinating deployments. This scales poorly.

## What It Does

- Detects API changes using AI semantic analysis
- Scans all repositories to find dependent services
- Generates specific code fixes for each affected service
- Creates pull requests automatically
- You review and merge

## Quick Start

```bash
npm install
cp .env.example .env
# Add ANTHROPIC_API_KEY and GITHUB_TOKEN to .env

npm run test        # Single-repo demo, no GitHub required
npm run cross-repo  # Multi-repo analysis against config/repos.json
npm run dashboard   # Web UI at localhost:3000
```

Requirements: Node.js 18+, an Anthropic API key, and (for PR automation) a GitHub token.

## Example

Before: `{ "userId": 1, "username": "john" }`
After: `{ "user": { "id": 1, "name": "john" } }`

ApiWatchdog detects this change, finds all services using `userId`, generates fixes changing `response.data.userId` to `response.data.user.id`, and creates PRs.

## Architecture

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

**Data flow:** change detected → dependency graph resolved → repos cloned/synced → affected files scanned → fixes generated per file → branch created → PR opened.

### Core components

- `lib/analyzer.js` — Claude integration: detects breaking changes, generates fixes
- `lib/multi-repo-manager.js` — repo clone/sync, dependency graph, usage scanning
- `lib/cross-repo-analyzer.js` — orchestrates the end-to-end workflow
- `lib/github-integration.js` — branch creation, commits, PR automation via Octokit
- `dashboard/` — Express web UI

## Configuration

Edit `config/repos.json`:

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

Or run `npm run setup` for an interactive prompt that builds this file for you.

## Commands

```bash
npm run test        # Demo with mock before/after schemas, no GitHub required
npm run cross-repo   # Analyze all configured repos (dry run by default)
npm run cross-repo -- --apply  # Same, but actually opens PRs
npm run dashboard    # Launch web interface
npm run setup        # Interactive configuration
```

## Tech Stack

- **AI:** Claude for semantic code analysis and fix generation
- **Backend:** Node.js, Express, simple-git
- **GitHub:** Octokit for PR automation
- **Frontend:** Vanilla JS (no build step)

## Scaling

Current: 2-10 repos, sequential processing. For more: add parallel processing, a persistent store for history/config, a job queue, and webhook-triggered analysis instead of manual/CLI triggers. The modular architecture supports this without refactoring the core pipeline.

## Status

Working scaffold with a functional demo, cross-repo pipeline, and PR automation. Bring your own repos in `config/repos.json` to try it end-to-end.
