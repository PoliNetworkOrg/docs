# Contributing across repositories (/docs/projects/contributing)

Use the [service architecture](/docs/projects) to find which component owns the behavior you want to change.
Start with that repository’s guide and run the smallest local setup that exercises the change.
If you need access to the `PoliNetworkOrg` GitHub organization, a review, or help getting set up, contact
the [IT team](/docs/intro#contacts).

## Find the right repository [#find-the-right-repository]

| I want to change… | Start in | When to involve another repository |
| --- | --- | --- |
| A stored record, database schema, API rule, or audit entry | **backend** | Update the affected API consumers if the contract or behavior changes. For changes to identity claims or granted permissions, check **auth** too. |
| A bot command, moderation action, or sync with Telegram | **telegram** | Involve **backend** if the bot needs a different procedure, event, or shared record. Involve **auth** if the action needs a new permission. |
| How staff edit content, manage volunteers, or see an error in the dashboard | **admin** | Involve **backend** if saving, validation, or API authorization must change. |
| A public page layout, fixed page copy, or translation | **web** | For managed content, authorized editors can update the value in **admin**. Changing its schema or the way it is edited may involve **backend** and **admin**. |
| Sign-in, account linking, an OIDC claim, or the permission catalog | **auth** | Check the clients that consume the changed claim or permission. For a dashboard access change, test the API decision in **backend** and what **admin** shows. |
| A short-link redirect, alias, statistic, or REST operation | **polinet.cc** | Coordinate with REST clients if the contract changes. Involve **auth** if the operator sign-in or permission contract needs to change. |
| Integrating a new service with Auth | **auth** | Start from Auth’s [service integration guide](https://github.com/PoliNetworkOrg/auth/blob/main/docs/service-integration-guide.md): use an OIDC library for user sign-in, and **auth-kit** if the service needs service tokens or API token verification. |
| The shared Auth TypeScript SDK (`@polinetwork/auth-kit`) | **auth-kit** | Coordinate with **auth** if the IdP contract or claims change, and update consuming services when publishing a new `@polinetwork/auth-kit` release. |
| CIE PDF signing on desktop (`esign` service or GPUI app) | **esign** | Involve **admin** and **backend** if the loopback signing flow or PAdES digest contract changes. |
| Live presentation polls, wheels, lotteries, or quizzes | **live-audience** | Involve **auth** if required roles/permissions change, or **backend** if the internal mailer endpoint changes. |
| The restyled Vaultwarden web client | **vault** | Keep compatibility with the upstream Bitwarden/Vaultwarden client API and OIDC sign-in. |
| Free classroom search (`aule.polinetwork.org`), its data API, or scrapers | **aule** | The frontend deploys to GitHub Pages, while the Cloudflare workers (`workers/api`, `workers/cron`) and scheduled workflows that fetch occupancy, opening hours, and photos are deployed separately. |
| Admission rankings UI, scraper/parser, or ranking data | **Rankings** / **rankings-backend-go** | Changes to the JSON schema in **rankings-backend-go** affect **rankings-data** and the **Rankings** frontend. |
| WeBeep desktop/mobile sync apps (prototype) | **webeep-sync** | Changes to the core or its TypeScript interface affect both the desktop (Tauri) and mobile (Expo) apps. |
| Liquid-glass UI lib, AI presentation skills, or technical docs | **glass** / **skills** / **docs** | Standalone repositories; update **docs** when service boundaries or operational procedures change. |

## Set up the project you need [#set-up-the-project-you-need]

| Repository | Local development and checks | Guide |
| --- | --- | --- |
| **backend** | Use Bun and the local PostgreSQL and Redis Compose services. Start with the default tests. For API smoke tests, choose local Auth or the Auth stand-in. Schema changes include a Drizzle migration and validation against a disposable PostgreSQL instance. | [Backend contributing guide](https://github.com/PoliNetworkOrg/backend/blob/main/CONTRIBUTING.md) |
| **telegram** | Start with `pnpm test`, `pnpm typecheck`, and `pnpm check`. Running the bot end to end needs Redis, a test bot and chat, a reachable Backend, and a dedicated `telegram-bot` service client registered in Auth. Use the same registered bot client ID in Backend for Socket.IO. | [Quick start](https://github.com/PoliNetworkOrg/telegram/blob/main/README.md#quick-start) · [IdP authorization](https://github.com/PoliNetworkOrg/telegram/blob/main/README.md#idp-authorization) |
| **admin** | Use agent mode for UI work with fixtures, or token-backed agent mode to try supported Backend screens. Use the signed-in stack to check OIDC, sessions, or People and Soci persistence. Run the checks listed in the contributing guide. | [Admin contributing guide](https://github.com/PoliNetworkOrg/admin/blob/main/CONTRIBUTING.md) |
| **web** | Use the README’s pnpm setup. For Backend-rendered pages, use local Backend and an Auth `website` service client with `backend:public:read`. Keep the Italian and English message keys in sync. Run `pnpm check`, `pnpm typecheck`, and `pnpm test`. | [Development setup](https://github.com/PoliNetworkOrg/web/blob/main/README.md#development) · [Website guides](https://github.com/PoliNetworkOrg/web/blob/main/GUIDES.md) |
| **auth** | Use Vite+ and the local Compose database. The seeded personas let you test common sign-in and permission cases. Use the full stack for changes that affect another application’s sign-in or access. | [Auth contributing guide](https://github.com/PoliNetworkOrg/auth/blob/main/CONTRIBUTING.md) |
| **polinet.cc** | Use Node and pnpm, a disposable PostgreSQL database, and a local session secret. Use the repository’s env template for runtime settings. Test REST changes against the ts-rest contract and follow the existing pg-mem test pattern. Run `pnpm check`, `pnpm test`, and `pnpm build`. | [Commands and configuration](https://github.com/PoliNetworkOrg/polinet.cc/blob/main/AGENTS.md#commands) · [Test guidance](https://github.com/PoliNetworkOrg/polinet.cc/blob/main/AGENTS.md#tests) |
| **auth-kit** | Use pnpm (Node ≥ 20.19 or Bun). Run `pnpm check`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. | [Auth Kit README](https://github.com/PoliNetworkOrg/auth-kit/blob/main/README.md) · [IdP contract](https://github.com/PoliNetworkOrg/auth-kit/blob/main/docs/contract.md) |
| **esign** | Go for the loopback signing service (`cmd/esign`) and Rust/GPUI for the desktop app (`gui/`). Run `go test ./...` and `go run ./cmd/esign --dev --soft` (uses a development key, no CIE or reader needed); follow the technical guide for platform PKCS#11 / CIE setup and builds. | [Technical docs](https://github.com/PoliNetworkOrg/esign/blob/main/docs/TECHNICAL.md) |
| **live-audience** | Use pnpm; copy `.env.example` to `.env` with `DEV_LOGIN=1` to run locally without Auth. Run `pnpm dev` and validate with `pnpm check`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. | [Live Audience README](https://github.com/PoliNetworkOrg/live-audience/blob/main/README.md) |
| **vault** | Use pnpm against a local Vaultwarden instance (started via Docker Compose), optionally populating it with `pnpm seed` and `pnpm seed:org`. Run `pnpm check`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. | [Vault README](https://github.com/PoliNetworkOrg/vault/blob/main/README.md) |
| **aule** | Use Node 22.18+ and pnpm (`pnpm install --frozen-lockfile`). Run `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. | [Aule README](https://github.com/PoliNetworkOrg/aule/blob/main/README.md) |
| **Rankings** | Use pnpm (`pnpm dev`, `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm build`). For scraper/parser changes, use Go in **rankings-backend-go**. | [Rankings README](https://github.com/PoliNetworkOrg/Rankings/blob/main/README.md) · [Backend README](https://github.com/PoliNetworkOrg/rankings-backend-go/blob/main/README.md) |
| **webeep-sync** | **Prototype:** install pinned Node, pnpm, and Rust via `mise install`, then run `mise run check`. Pick an issue from the project board before larger changes. | [Contributing guide](https://github.com/PoliNetworkOrg/webeep-sync/blob/main/CONTRIBUTING.md) · [Project docs](https://github.com/PoliNetworkOrg/webeep-sync/blob/main/docs/README.md) |
| **glass** / **skills** / **docs** | Standalone repos (`glass` and `docs` use pnpm; `skills` is a Markdown/content repo). Follow each repository's README. | [Glass](https://github.com/PoliNetworkOrg/glass/blob/main/README.md) · [Skills](https://github.com/PoliNetworkOrg/skills/blob/main/README.md) · [Docs](https://github.com/PoliNetworkOrg/docs/blob/main/README.md) |

The Auth guide walks through registering Backend and Admin together and verifying a signed-in request. For Web or
Telegram, register a separate development service client using Auth’s service integration guide. Use synthetic data,
local credentials, and isolated test services. Keep credentials and exported data out of commits and PR descriptions.
For parallel checkouts, follow the local stack’s port and Compose project instructions.
[Connect the local stack](https://github.com/PoliNetworkOrg/auth/blob/main/CONTRIBUTING.md#connect-the-local-stack) ·
[Service client registration](https://github.com/PoliNetworkOrg/auth/blob/main/docs/service-integration-guide.md#31-as-the-service-itself-client-credentials) ·
[Parallel checkouts](https://github.com/PoliNetworkOrg/auth/blob/main/CONTRIBUTING.md#run-multiple-local-stacks)

## Coordinate a change across repositories [#coordinate-a-change-across-repositories]

1. **Start with the owner of the contract.** For a tRPC shape or shared data change, update Backend’s schema,
   procedures, policy, and tests as applicable. Add compatible fields where possible so existing consumers
   keep working while the change rolls out. For changes to identity claims, permissions, or OAuth client grants,
   check the Auth integration contract first.
2. **Update the consumers.** Backend publishes the `@polinetwork/backend` package used by Admin, Web, and Telegram.
   When a consumer needs a new type or exported contract, update its dependency and lockfile once the package is
   available. Check that the running Backend also serves the required API and has applied any migrations.
3. **Verify the complete workflow.** Test the operation from the actual consumer with permissions that should
   allow it and, for an authorization change, permissions that should deny it. For a Freshman field, verify that
   editing and saving it in Admin changes what visitors see on Web.
4. **Link companion PRs.** Describe the affected contract, the checks you ran, and any package release, migration,
   or Auth configuration that must come before a consumer can use the change. Follow the target repo’s commit and
   review conventions.

[Backend package release workflow](https://github.com/PoliNetworkOrg/backend/blob/main/.github/workflows/release.yaml) ·
[Backend contribution checklist](https://github.com/PoliNetworkOrg/backend/blob/main/CONTRIBUTING.md#pull-requests) ·
[Auth integration guide](https://github.com/PoliNetworkOrg/auth/blob/main/docs/service-integration-guide.md)
