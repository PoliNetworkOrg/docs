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

## Example: a Freshman Telegram Hub link [#example-a-freshman-telegram-hub-link]

1. The Telegram bot synchronizes group records and invite links into Backend.
2. An authorized Admin user selects a group for a Freshman Telegram Hub slot. Backend stores the group reference.
3. Web reads `web.freshman.getContent` to render `/matricole`. Backend resolves the current invite link from the
   stored group reference. When the bot synchronizes a new invite link, the next page load reflects it.

[Freshman API and data model](https://github.com/PoliNetworkOrg/backend/blob/main/README.md#freshman-content) ·
[Dashboard editor](https://github.com/PoliNetworkOrg/admin/blob/main/README.md#freshman-content)

For development setup, checks, and examples of changes that span repositories, see
[Contributing across repositories](/docs/projects/contributing).
