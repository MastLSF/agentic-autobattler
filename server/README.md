# Demo 1 Match Pool

## Official public pool
The default HTTPS endpoint is configured in [game/brand.js](../game/brand.js). [Health and squad count](https://aab-match-pool.minormoon17.chatgpt.site/health). The public Worker runs on Sites with Cloudflare D1. It accepts anonymous squad submissions, checks firmware and CommandAI with the game's validators, and stores a SHA-256 digest of each management token. Clients keep the original token locally per endpoint. Only the squad configuration, public ID and creation time are shared with opponents.

The pool is capped at 5,000 entries. Requests are throttled in minute buckets. There are no accounts, ranking, or server-side battles. The version is built from Brand.version. When changing the game protocol or version, deploy the corresponding Worker before shipping the client.

Maintenance: `node scripts/build-pool.cjs` assembles the Worker and ordered SQL migrations in `dist/pool-host/` from `server/official/` and the two game validators. The Worker uses a D1 binding named `DB`. Keep prior migrations intact. Deploying a game release does not deploy the service.
Run `node server/official.test.cjs` with Node 24 for an isolated in-memory SQLite integration test. Explicit `--live` performs real temporary publications and withdrawal on the configured public service.

## Self-hosted pool
Node.js 18+; zero third-party dependencies. Start from this directory's parent:

```powershell
$env:MATCH_HOST='0.0.0.0'; $env:MATCH_PORT='8787'; $env:MATCH_DATA='./match-data'; node server/match-pool.cjs
```

For LAN-only testing, leave `MATCH_HOST` at `127.0.0.1`; remote clients need a reachable HTTPS endpoint (reverse proxy/tunnel). Do not expose the local Agent bridge. Persistent JSON entries live in `MATCH_DATA`; back up that directory.

API: `GET /health`; `POST /api/v1/entries` with `{owner,config}`; `GET /api/v1/opponents?gameVersion=...&exclude=<id>`; `DELETE /api/v1/entries/:id` with `X-Delete-Token`. Config schema v1 uses `protocol: aab-demo1`, four distinct `{key,x,y,fw}` units and optional `hub`. Server enforces JSON size, basic structural validation and version/protocol matching; the game client performs authoritative engine/schema validation through `Harness.validate` before battle. No arbitrary code is accepted or executed. Deletion credentials are returned to the publishing client and should be kept private. This is an unauthenticated demo service; rate limiting is per source IP, not production-grade abuse protection.

Client: click **匹配池**, choose **自建匹配池**, set service URL, publish the current team, then fetch an opponent. The game simulation remains local. Current demo protocol is `aab-demo1` and game version `0.3.4.1-demo`.

Run server API smoke test: `node server/match-pool.test.cjs`.
