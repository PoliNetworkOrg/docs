# Service architecture (/docs/projects)

Auth is the identity and permission source. Backend owns shared application data and exposes the typed API
used by Admin, Web, and the Telegram bot. The shortener uses Auth for operator sign-in and manages its links
through its own API and database.

## Repository responsibilities [#repository-responsibilities]

| Repository | What belongs there | Where to start |
| --- | --- | --- |
| [backend](https://github.com/PoliNetworkOrg/backend) | Shared tRPC procedures, input validation, authorization at the API boundary, and PostgreSQL migrations. Owns the data for groups, website content, People and Soci, regulations, e-signing, and application audit records. | [API and authentication](https://github.com/PoliNetworkOrg/backend/blob/main/README.md#authentication) |
| [telegram](https://github.com/PoliNetworkOrg/telegram) | The bot inside Telegram. Owns commands, callback menus, moderation actions and jobs, group synchronization, and delivery of moderation audit records to Backend. | [Bot authorization and integration](https://github.com/PoliNetworkOrg/telegram/blob/main/README.md#idp-authorization) |
| [admin](https://github.com/PoliNetworkOrg/admin) | The staff and volunteer dashboard. Owns screens, forms, navigation, server functions, and the server-side dashboard session. Operators use it to manage records held by Backend. | [Dashboard architecture](https://github.com/PoliNetworkOrg/admin/blob/main/AGENTS.md#architecture) |
| [web](https://github.com/PoliNetworkOrg/web) | The public site at `polinetwork.org`. Owns pages, layout, fixed Italian and English copy, and public forms. It renders managed content fetched from Backend. | [Website README](https://github.com/PoliNetworkOrg/web/blob/main/README.md) |
| [auth](https://github.com/PoliNetworkOrg/auth) | The OpenID Connect (OIDC) identity provider. Owns user accounts, linked identities such as Telegram, passkeys, roles and permissions, application registration, and token issuance. | [Auth README](https://github.com/PoliNetworkOrg/auth/blob/main/README.md) |
| [polinet.cc](https://github.com/PoliNetworkOrg/polinet.cc) | The URL shortener. Owns public redirects, aliases, click statistics, the link-management dashboard, and access to its REST API. It stores shortener data in its own PostgreSQL database. | [Shortener architecture](https://github.com/PoliNetworkOrg/polinet.cc/blob/main/AGENTS.md#layout) |
| [auth-kit](https://github.com/PoliNetworkOrg/auth-kit) | Shared TypeScript SDK (`@polinetwork/auth-kit`) for integrating Node and Bun services with `auth.polinetwork.org`, including the IdP contract, access snapshots, and signed identity events. | [Auth Kit README](https://github.com/PoliNetworkOrg/auth-kit/blob/main/README.md) · [IdP contract](https://github.com/PoliNetworkOrg/auth-kit/blob/main/docs/contract.md) |
| [esign](https://github.com/PoliNetworkOrg/esign) | Local CIE PDF signing service (Go) and desktop UI (Rust GPUI) for Windows, macOS, and Linux. Signs PAdES digests prepared by Backend when triggered from Admin; the CIE PIN stays on the user's machine. | [eSign README](https://github.com/PoliNetworkOrg/esign/blob/main/README.en.md) · [Technical docs](https://github.com/PoliNetworkOrg/esign/blob/main/docs/TECHNICAL.md) |
| [live-audience](https://github.com/PoliNetworkOrg/live-audience) | Live audience engagement tool at `live.polinetwork.org` (polls, word clouds, prize wheel, lottery, and quizzes for presentations). Anyone with a PoliNetwork account can sign in through Auth (`socio` is only required for Soci-only activities, and `live-audience:admin` for admin pages); it stores its own SQLite data and sends Secret Santa emails through Backend. | [Live Audience README](https://github.com/PoliNetworkOrg/live-audience/blob/main/README.md) |
| [vault](https://github.com/PoliNetworkOrg/vault) | PoliNetwork's restyled web client for Vaultwarden (`vaultbeta.polinetwork.org`), talking to an unmodified Vaultwarden server (`vault.polinetwork.org`) over the Bitwarden client API with client-side decryption and OIDC sign-in. | [Vault README](https://github.com/PoliNetworkOrg/vault/blob/main/README.md) |

## Standalone apps and shared tools [#standalone-apps-and-shared-tools]

These active repositories run independently of the core Backend/Admin stack (on GitHub Pages, as desktop/mobile apps, or as shared libraries and content):

| Repository | What belongs there | Where to start |
| --- | --- | --- |
| [aule](https://github.com/PoliNetworkOrg/aule) | Free classroom finder for Politecnico di Milano at `aule.polinetwork.org` (search rooms, buildings, courses, and professors). Holds the frontend (GitHub Pages), Cloudflare workers (`workers/api`, `workers/cron`) deployed separately, and workflows that fetch occupancy, opening hours, and photos. | [Aule README](https://github.com/PoliNetworkOrg/aule/blob/main/README.md) |
| [Rankings](https://github.com/PoliNetworkOrg/Rankings) | Politecnico di Milano admission rankings (*graduatorie*) web app at `rankings.polinetwork.org`. Fetches JSON snapshots from `rankings-data` at runtime. | [Rankings README](https://github.com/PoliNetworkOrg/Rankings/blob/main/README.md) |
| [rankings-backend-go](https://github.com/PoliNetworkOrg/rankings-backend-go) · [rankings-data](https://github.com/PoliNetworkOrg/rankings-data) | Go scraper/parser CLI and scheduled data store that download Politecnico di Milano ranking pages and publish the JSON read by `Rankings`. | [Rankings Backend README](https://github.com/PoliNetworkOrg/rankings-backend-go/blob/main/README.md) · [Data store](https://github.com/PoliNetworkOrg/rankings-data) |
| [webeep-sync](https://github.com/PoliNetworkOrg/webeep-sync) | **Prototype (active development):** successor WeBeep apps for Politecnico di Milano — desktop app (Tauri 2, React, Rust) to sync course files and mobile app (React Native, Expo) to browse them offline. There is nothing to install yet; students looking for the working desktop app should use the [original release](https://github.com/toto04/webeep-sync/releases). | [Project docs](https://github.com/PoliNetworkOrg/webeep-sync/blob/main/docs/README.md) · [Contributing](https://github.com/PoliNetworkOrg/webeep-sync/blob/main/CONTRIBUTING.md) |
| [glass](https://github.com/PoliNetworkOrg/glass) | Shared `@polinetwork/glass` WebGL2/CSS liquid-glass UI library. | [Glass README](https://github.com/PoliNetworkOrg/glass/blob/main/README.md) |
| [skills](https://github.com/PoliNetworkOrg/skills) | AI agent skills (`polinetwork-slides`, `polinetwork-content-slides`) for PoliNetwork presentations and content. | [Skills README](https://github.com/PoliNetworkOrg/skills/blob/main/README.md) |
| [docs](https://github.com/PoliNetworkOrg/docs) | This technical documentation site at `docs.polinetwork.org` (Fumadocs on React Router, deployed to GitHub Pages). | [Docs README](https://github.com/PoliNetworkOrg/docs/blob/main/README.md) |

## How requests flow [#how-requests-flow]

```mermaid
flowchart LR
  Web["web"] -->|"Content and reports"| Backend["backend"]
  Admin["admin"] -->|"Read and change data"| Backend
  Bot["telegram"] -->|"Sync and audit"| Backend
  Backend -->|"Socket.IO events and commands"| Bot
  Backend -->|"Access snapshot and People roles"| Auth["auth"]
  Auth -->|"Signed identity events"| Backend
  Admin -->|"Sign users in"| Auth
  Web -->|"Get service token"| Auth
  Bot -->|"Get service token"| Auth
  Shortener["polinet.cc"] -->|"Sign operators in"| Auth
```

**Admin signs people in through Auth.** Its server keeps tokens in a dedicated Redis session store and forwards a
user access token to Backend. Admin uses `me.access` to decide what to show. Backend checks each procedure’s
required scope and permission independently. [Dashboard authentication](https://github.com/PoliNetworkOrg/auth/blob/main/docs/service-integration-guide.md#32-for-a-signed-in-person-authorization-code)

**Web and Telegram call Backend as services.** Web visitors can browse without an account. The website server
uses its own service token to read public content and sends the problem-report form through a website-specific
Backend endpoint. The bot uses its own Auth-issued service access token for Backend calls and Socket.IO.
For user-initiated operations it identifies the Telegram actor on its authenticated tRPC request.
Backend resolves the linked user’s permissions. The bot applies chat-local administrator rules where its commands
allow them. [Website server client](https://github.com/PoliNetworkOrg/web/blob/main/src/lib/backend.server.ts) ·
[Bot authorization](https://github.com/PoliNetworkOrg/telegram/blob/main/README.md#idp-authorization)

**Backend obtains identity and permissions from Auth.** Backend verifies tokens against Auth’s public signing keys
and authorizes calls using a local copy of the access snapshot. It polls Auth for that snapshot and receives signed
events when configured. For workflows such as People role assignments, Backend persists the domain record and
requests the corresponding role change from Auth. [Backend authentication](https://github.com/PoliNetworkOrg/backend/blob/main/README.md#authentication) ·
[People roles](https://github.com/PoliNetworkOrg/auth/blob/main/README.md#people-roles)

**The shortener has two access paths.** People open public short links directly. Operators sign in through Auth,
and the shortener maps `polinetcc:read` and `polinetcc:write` to its local viewer and admin roles. API clients in an
authenticated deployment send shortener-issued API tokens to the REST API. The shortener publishes its API
documentation at `/api` and its OpenAPI schema at `/openapi.json`. [Shortener deployment notes](https://github.com/PoliNetworkOrg/polinet.cc/blob/main/AGENTS.md#deployment-and-other-repositories) ·
[REST contract source](https://github.com/PoliNetworkOrg/polinet.cc/blob/main/packages/contract/src/contract.ts)

**Other connected apps and clients.** `live-audience` signs participants and admins in through Auth (with `DEV_LOGIN=1` for local development) and sends Secret Santa emails through Backend's internal mailer endpoint. `esign` runs locally on `127.0.0.1:47321`: Admin opens it in a popup to sign a PAdES digest prepared by Backend using the user's CIE card. `vault` talks directly to Vaultwarden's client API and relies on Vaultwarden's OIDC sign-in through Auth. New services start from Auth’s [service integration guide](https://github.com/PoliNetworkOrg/auth/blob/main/docs/service-integration-guide.md): use an OIDC library to sign people in, and `@polinetwork/auth-kit` to get service tokens or to verify access tokens in an API.

## Example: a Freshman Telegram Hub link [#example-a-freshman-telegram-hub-link]

1. The Telegram bot synchronizes group records and invite links into Backend.
2. An authorized Admin user selects a group for a Freshman Telegram Hub slot. Backend stores the group reference.
3. Web reads `web.freshman.getContent` to render `/matricole`. Backend resolves the current invite link from the
   stored group reference. When the bot synchronizes a new invite link, the next page load reflects it.

[Freshman API and data model](https://github.com/PoliNetworkOrg/backend/blob/main/README.md#freshman-content) ·
[Dashboard editor](https://github.com/PoliNetworkOrg/admin/blob/main/README.md#freshman-content)

For development setup, checks, and examples of changes that span repositories, see
[Contributing across repositories](/docs/projects/contributing).
