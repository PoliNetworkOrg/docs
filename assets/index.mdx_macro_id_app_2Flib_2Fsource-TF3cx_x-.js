import{i as e}from"./rolldown-runtime-Dd_uD5pT.js";import{t}from"./jsx-runtime-DREnUpxT.js";var n=e(t()),r={title:`Service architecture`,description:`What each PoliNetwork service owns and how the services work together.`},i=`Auth is the identity and permission source. Backend owns shared application data and exposes the typed API
used by Admin, Web, and the Telegram bot. The shortener uses Auth for operator sign-in and manages its links
through its own API and database.

## Repository responsibilities [#repository-responsibilities]

| Repository | What belongs there | Where to start |
| --- | --- | --- |
| [backend](https://github.com/PoliNetworkOrg/backend) | Shared tRPC procedures, input validation, authorization at the API boundary, and PostgreSQL migrations. Owns the data for groups, website content, People and Soci, regulations, e-signing, and application audit records. | [API and authentication](https://github.com/PoliNetworkOrg/backend/blob/main/README.md#authentication) |
| [telegram](https://github.com/PoliNetworkOrg/telegram) | The bot inside Telegram. Owns commands, callback menus, moderation actions and jobs, group synchronization, and delivery of moderation audit records to Backend. | [Bot authorization and integration](https://github.com/PoliNetworkOrg/telegram/blob/main/README.md#idp-authorization) |
| [admin](https://github.com/PoliNetworkOrg/admin) | The staff and volunteer dashboard. Owns screens, forms, navigation, server functions, and the server-side dashboard session. Operators use it to manage records held by Backend. | [Dashboard architecture](https://github.com/PoliNetworkOrg/admin/blob/main/AGENTS.md#architecture) |
| [web](https://github.com/PoliNetworkOrg/web) | The public site at \`polinetwork.org\`. Owns pages, layout, fixed Italian and English copy, and public forms. It renders managed content fetched from Backend. | [Website README](https://github.com/PoliNetworkOrg/web/blob/main/README.md) |
| [auth](https://github.com/PoliNetworkOrg/auth) | The OpenID Connect (OIDC) identity provider. Owns user accounts, linked identities such as Telegram, passkeys, roles and permissions, application registration, and token issuance. | [Auth README](https://github.com/PoliNetworkOrg/auth/blob/main/README.md) |
| [polinet.cc](https://github.com/PoliNetworkOrg/polinet.cc) | The URL shortener. Owns public redirects, aliases, click statistics, the link-management dashboard, and access to its REST API. It stores shortener data in its own PostgreSQL database. | [Shortener architecture](https://github.com/PoliNetworkOrg/polinet.cc/blob/main/AGENTS.md#layout) |

## How requests flow [#how-requests-flow]

\`\`\`mermaid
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
\`\`\`

**Admin signs people in through Auth.** Its server keeps tokens in a dedicated Redis session store and forwards a
user access token to Backend. Admin uses \`me.access\` to decide what to show. Backend checks each procedure’s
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
and the shortener maps \`polinetcc:read\` and \`polinetcc:write\` to its local viewer and admin roles. API clients in an
authenticated deployment send shortener-issued API tokens to the REST API. The shortener publishes its API
documentation at \`/api\` and its OpenAPI schema at \`/openapi.json\`. [Shortener deployment notes](https://github.com/PoliNetworkOrg/polinet.cc/blob/main/AGENTS.md#deployment-and-other-repositories) ·
[REST contract source](https://github.com/PoliNetworkOrg/polinet.cc/blob/main/packages/contract/src/contract.ts)

## Example: a Freshman Telegram Hub link [#example-a-freshman-telegram-hub-link]

1. The Telegram bot synchronizes group records and invite links into Backend.
2. An authorized Admin user selects a group for a Freshman Telegram Hub slot. Backend stores the group reference.
3. Web reads \`web.freshman.getContent\` to render \`/matricole\`. Backend resolves the current invite link from the
   stored group reference. When the bot synchronizes a new invite link, the next page load reflects it.

[Freshman API and data model](https://github.com/PoliNetworkOrg/backend/blob/main/README.md#freshman-content) ·
[Dashboard editor](https://github.com/PoliNetworkOrg/admin/blob/main/README.md#freshman-content)

For development setup, checks, and examples of changes that span repositories, see
[Contributing across repositories](/docs/projects/contributing).
`,a={contents:[{heading:void 0,content:`Auth is the identity and permission source. Backend owns shared application data and exposes the typed API
used by Admin, Web, and the Telegram bot. The shortener uses Auth for operator sign-in and manages its links
through its own API and database.`},{heading:`repository-responsibilities`,content:`| Repository | What belongs there                                                                                                                                                                                                         | Where to start         |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| backend    | Shared tRPC procedures, input validation, authorization at the API boundary, and PostgreSQL migrations. Owns the data for groups, website content, People and Soci, regulations, e-signing, and application audit records. | API and authentication |`,table:`table-0`},{heading:`repository-responsibilities`,content:`| Repository | What belongs there                                                                                                                                               | Where to start                    |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| telegram   | The bot inside Telegram. Owns commands, callback menus, moderation actions and jobs, group synchronization, and delivery of moderation audit records to Backend. | Bot authorization and integration |`,table:`table-0`},{heading:`repository-responsibilities`,content:`| Repository | What belongs there                                                                                                                                                               | Where to start         |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| admin      | The staff and volunteer dashboard. Owns screens, forms, navigation, server functions, and the server-side dashboard session. Operators use it to manage records held by Backend. | Dashboard architecture |`,table:`table-0`},{heading:`repository-responsibilities`,content:`| Repository | What belongs there                                                                                                                                           | Where to start |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| web        | The public site at \`polinetwork.org\`. Owns pages, layout, fixed Italian and English copy, and public forms. It renders managed content fetched from Backend. | Website README |`,table:`table-0`},{heading:`repository-responsibilities`,content:`| Repository | What belongs there                                                                                                                                                                  | Where to start |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| auth       | The OpenID Connect (OIDC) identity provider. Owns user accounts, linked identities such as Telegram, passkeys, roles and permissions, application registration, and token issuance. | Auth README    |`,table:`table-0`},{heading:`repository-responsibilities`,content:`| Repository | What belongs there                                                                                                                                                                       | Where to start         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| polinet.cc | The URL shortener. Owns public redirects, aliases, click statistics, the link-management dashboard, and access to its REST API. It stores shortener data in its own PostgreSQL database. | Shortener architecture |`,table:`table-0`},{heading:`how-requests-flow`,content:`**Admin signs people in through Auth.** Its server keeps tokens in a dedicated Redis session store and forwards a
user access token to Backend. Admin uses \`me.access\` to decide what to show. Backend checks each procedure’s
required scope and permission independently. Dashboard authentication`},{heading:`how-requests-flow`,content:`**Web and Telegram call Backend as services.** Web visitors can browse without an account. The website server
uses its own service token to read public content and sends the problem-report form through a website-specific
Backend endpoint. The bot uses its own Auth-issued service access token for Backend calls and Socket.IO.
For user-initiated operations it identifies the Telegram actor on its authenticated tRPC request.
Backend resolves the linked user’s permissions. The bot applies chat-local administrator rules where its commands
allow them. Website server client ·
Bot authorization`},{heading:`how-requests-flow`,content:`**Backend obtains identity and permissions from Auth.** Backend verifies tokens against Auth’s public signing keys
and authorizes calls using a local copy of the access snapshot. It polls Auth for that snapshot and receives signed
events when configured. For workflows such as People role assignments, Backend persists the domain record and
requests the corresponding role change from Auth. Backend authentication ·
People roles`},{heading:`how-requests-flow`,content:"**The shortener has two access paths.** People open public short links directly. Operators sign in through Auth,\nand the shortener maps `polinetcc:read` and `polinetcc:write` to its local viewer and admin roles. API clients in an\nauthenticated deployment send shortener-issued API tokens to the REST API. The shortener publishes its API\ndocumentation at `/api` and its OpenAPI schema at `/openapi.json`. Shortener deployment notes ·\nREST contract source"},{heading:`example-a-freshman-telegram-hub-link`,content:`The Telegram bot synchronizes group records and invite links into Backend.`},{heading:`example-a-freshman-telegram-hub-link`,content:`An authorized Admin user selects a group for a Freshman Telegram Hub slot. Backend stores the group reference.`},{heading:`example-a-freshman-telegram-hub-link`,content:"Web reads `web.freshman.getContent` to render `/matricole`. Backend resolves the current invite link from the\nstored group reference. When the bot synchronizes a new invite link, the next page load reflects it."},{heading:`example-a-freshman-telegram-hub-link`,content:`Freshman API and data model ·
Dashboard editor`},{heading:`example-a-freshman-telegram-hub-link`,content:`For development setup, checks, and examples of changes that span repositories, see
Contributing across repositories.`}],headings:[{id:`repository-responsibilities`,content:`Repository responsibilities`},{id:`how-requests-flow`,content:`How requests flow`},{id:`example-a-freshman-telegram-hub-link`,content:`Example: a Freshman Telegram Hub link`}]},o=[{depth:2,url:`#repository-responsibilities`,title:(0,n.jsx)(n.Fragment,{children:`Repository responsibilities`})},{depth:2,url:`#how-requests-flow`,title:(0,n.jsx)(n.Fragment,{children:`How requests flow`})},{depth:2,url:`#example-a-freshman-telegram-hub-link`,title:(0,n.jsx)(n.Fragment,{children:`Example: a Freshman Telegram Hub link`})}];function s(e){let t={a:`a`,code:`code`,h2:`h2`,li:`li`,ol:`ol`,p:`p`,strong:`strong`,table:`table`,tbody:`tbody`,td:`td`,th:`th`,thead:`thead`,tr:`tr`,...e.components},{Mermaid:r}=t;return r||l(`Mermaid`,!0),(0,n.jsxs)(n.Fragment,{children:[(0,n.jsx)(t.p,{children:`Auth is the identity and permission source. Backend owns shared application data and exposes the typed API
used by Admin, Web, and the Telegram bot. The shortener uses Auth for operator sign-in and manages its links
through its own API and database.`}),`
`,(0,n.jsx)(t.h2,{id:`repository-responsibilities`,children:`Repository responsibilities`}),`
`,(0,n.jsxs)(t.table,{children:[(0,n.jsx)(t.thead,{children:(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.th,{children:`Repository`}),(0,n.jsx)(t.th,{children:`What belongs there`}),(0,n.jsx)(t.th,{children:`Where to start`})]})}),(0,n.jsxs)(t.tbody,{children:[(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/backend`,children:`backend`})}),(0,n.jsx)(t.td,{children:`Shared tRPC procedures, input validation, authorization at the API boundary, and PostgreSQL migrations. Owns the data for groups, website content, People and Soci, regulations, e-signing, and application audit records.`}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/backend/blob/main/README.md#authentication`,children:`API and authentication`})})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/telegram`,children:`telegram`})}),(0,n.jsx)(t.td,{children:`The bot inside Telegram. Owns commands, callback menus, moderation actions and jobs, group synchronization, and delivery of moderation audit records to Backend.`}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/telegram/blob/main/README.md#idp-authorization`,children:`Bot authorization and integration`})})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/admin`,children:`admin`})}),(0,n.jsx)(t.td,{children:`The staff and volunteer dashboard. Owns screens, forms, navigation, server functions, and the server-side dashboard session. Operators use it to manage records held by Backend.`}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/admin/blob/main/AGENTS.md#architecture`,children:`Dashboard architecture`})})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/web`,children:`web`})}),(0,n.jsxs)(t.td,{children:[`The public site at `,(0,n.jsx)(t.code,{children:`polinetwork.org`}),`. Owns pages, layout, fixed Italian and English copy, and public forms. It renders managed content fetched from Backend.`]}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/web/blob/main/README.md`,children:`Website README`})})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/auth`,children:`auth`})}),(0,n.jsx)(t.td,{children:`The OpenID Connect (OIDC) identity provider. Owns user accounts, linked identities such as Telegram, passkeys, roles and permissions, application registration, and token issuance.`}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/auth/blob/main/README.md`,children:`Auth README`})})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/polinet.cc`,children:`polinet.cc`})}),(0,n.jsx)(t.td,{children:`The URL shortener. Owns public redirects, aliases, click statistics, the link-management dashboard, and access to its REST API. It stores shortener data in its own PostgreSQL database.`}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/polinet.cc/blob/main/AGENTS.md#layout`,children:`Shortener architecture`})})]})]})]}),`
`,(0,n.jsx)(t.h2,{id:`how-requests-flow`,children:`How requests flow`}),`
`,(0,n.jsx)(r,{chart:`flowchart LR
  Web["web"] -->|"Content and reports"| Backend["backend"]
  Admin["admin"] -->|"Read and change data"| Backend
  Bot["telegram"] -->|"Sync and audit"| Backend
  Backend -->|"Socket.IO events and commands"| Bot
  Backend -->|"Access snapshot and People roles"| Auth["auth"]
  Auth -->|"Signed identity events"| Backend
  Admin -->|"Sign users in"| Auth
  Web -->|"Get service token"| Auth
  Bot -->|"Get service token"| Auth
  Shortener["polinet.cc"] -->|"Sign operators in"| Auth`}),`
`,(0,n.jsxs)(t.p,{children:[(0,n.jsx)(t.strong,{children:`Admin signs people in through Auth.`}),` Its server keeps tokens in a dedicated Redis session store and forwards a
user access token to Backend. Admin uses `,(0,n.jsx)(t.code,{children:`me.access`}),` to decide what to show. Backend checks each procedure’s
required scope and permission independently. `,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/auth/blob/main/docs/service-integration-guide.md#32-for-a-signed-in-person-authorization-code`,children:`Dashboard authentication`})]}),`
`,(0,n.jsxs)(t.p,{children:[(0,n.jsx)(t.strong,{children:`Web and Telegram call Backend as services.`}),` Web visitors can browse without an account. The website server
uses its own service token to read public content and sends the problem-report form through a website-specific
Backend endpoint. The bot uses its own Auth-issued service access token for Backend calls and Socket.IO.
For user-initiated operations it identifies the Telegram actor on its authenticated tRPC request.
Backend resolves the linked user’s permissions. The bot applies chat-local administrator rules where its commands
allow them. `,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/web/blob/main/src/lib/backend.server.ts`,children:`Website server client`}),` ·
`,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/telegram/blob/main/README.md#idp-authorization`,children:`Bot authorization`})]}),`
`,(0,n.jsxs)(t.p,{children:[(0,n.jsx)(t.strong,{children:`Backend obtains identity and permissions from Auth.`}),` Backend verifies tokens against Auth’s public signing keys
and authorizes calls using a local copy of the access snapshot. It polls Auth for that snapshot and receives signed
events when configured. For workflows such as People role assignments, Backend persists the domain record and
requests the corresponding role change from Auth. `,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/backend/blob/main/README.md#authentication`,children:`Backend authentication`}),` ·
`,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/auth/blob/main/README.md#people-roles`,children:`People roles`})]}),`
`,(0,n.jsxs)(t.p,{children:[(0,n.jsx)(t.strong,{children:`The shortener has two access paths.`}),` People open public short links directly. Operators sign in through Auth,
and the shortener maps `,(0,n.jsx)(t.code,{children:`polinetcc:read`}),` and `,(0,n.jsx)(t.code,{children:`polinetcc:write`}),` to its local viewer and admin roles. API clients in an
authenticated deployment send shortener-issued API tokens to the REST API. The shortener publishes its API
documentation at `,(0,n.jsx)(t.code,{children:`/api`}),` and its OpenAPI schema at `,(0,n.jsx)(t.code,{children:`/openapi.json`}),`. `,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/polinet.cc/blob/main/AGENTS.md#deployment-and-other-repositories`,children:`Shortener deployment notes`}),` ·
`,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/polinet.cc/blob/main/packages/contract/src/contract.ts`,children:`REST contract source`})]}),`
`,(0,n.jsx)(t.h2,{id:`example-a-freshman-telegram-hub-link`,children:`Example: a Freshman Telegram Hub link`}),`
`,(0,n.jsxs)(t.ol,{children:[`
`,(0,n.jsx)(t.li,{children:`The Telegram bot synchronizes group records and invite links into Backend.`}),`
`,(0,n.jsx)(t.li,{children:`An authorized Admin user selects a group for a Freshman Telegram Hub slot. Backend stores the group reference.`}),`
`,(0,n.jsxs)(t.li,{children:[`Web reads `,(0,n.jsx)(t.code,{children:`web.freshman.getContent`}),` to render `,(0,n.jsx)(t.code,{children:`/matricole`}),`. Backend resolves the current invite link from the
stored group reference. When the bot synchronizes a new invite link, the next page load reflects it.`]}),`
`]}),`
`,(0,n.jsxs)(t.p,{children:[(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/backend/blob/main/README.md#freshman-content`,children:`Freshman API and data model`}),` ·
`,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/admin/blob/main/README.md#freshman-content`,children:`Dashboard editor`})]}),`
`,(0,n.jsxs)(t.p,{children:[`For development setup, checks, and examples of changes that span repositories, see
`,(0,n.jsx)(t.a,{href:`/docs/projects/contributing`,children:`Contributing across repositories`}),`.`]})]})}function c(e={}){let{wrapper:t}=e.components||{};return t?(0,n.jsx)(t,{...e,children:(0,n.jsx)(s,{...e})}):s(e)}function l(e,t){throw Error(`Expected `+(t?`component`:`object`)+" `"+e+"` to be defined: you likely forgot to import, pass, or provide it.")}export{i as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};