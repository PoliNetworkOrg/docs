import{i as e}from"./rolldown-runtime-Dd_uD5pT.js";import{t}from"./jsx-runtime-DREnUpxT.js";var n=e(t()),r={title:`SSO Gateway`,description:`Planned Traefik and oauth2-proxy SSO gateway design for apps without native OIDC login.`},i=`<Callout type="warning" title="Not deployed yet">

The shared SSO gateway (\`infrastructure/sso\`) and Traefik \`X-Forwarded-*\` trust
described on this page are tracked in
[\`polinetwork-cd#34\`](https://github.com/PoliNetworkOrg/polinetwork-cd/pull/34)
and are not deployed on \`main\` yet. Until that PR is merged, apps that need a
login gate run a per-app \`oauth2-proxy\` instance (see \`apps/gatus/\` in
\`polinetwork-cd\`).

</Callout>

## Overview [#overview]

Some apps have no login of their own, or one we'd rather not maintain.
For those, Traefik asks an **SSO gateway** whether each request may go through. The
gateway signs people in with [PoliNetwork Auth](https://auth.polinetwork.org) and lets
through only people who hold the permission that app requires.

The gateway uses [oauth2-proxy](https://oauth2-proxy.github.io/oauth2-proxy/),
planned in \`infrastructure/sso\` in
[polinetwork-cd](https://github.com/PoliNetworkOrg/polinetwork-cd).
It will replace Cloudflare Access for HTTP apps. SSH to the node still goes through
Cloudflare Access for Infrastructure (see [Setup](/docs/infrastructure/getting-started/setup)).

<Callout type="info" title="Apps with their own OIDC login">

Apps that can sign people in with OIDC themselves (Grafana, the Flux Web UI, Vaultwarden,
our own apps) keep doing so with their own client on PoliNetwork Auth. The gateway is for
everything else.

</Callout>

## How a request goes through [#how-a-request-goes-through]

\`\`\`mermaid
sequenceDiagram
  participant B as Browser
  participant T as Traefik
  participant P as oauth2-proxy (sso)
  participant A as auth.polinetwork.org
  participant K as App
  B->>T: GET https://myapp.polinetwork.org/
  T->>P: forwardAuth: /?allowed_groups=myapp:access
  alt no session
    P-->>T: 302 to auth.polinetwork.org
    T-->>B: 302
    B->>A: sign in
    A-->>B: 302 to sso.polinetwork.org/oauth2/callback
    B->>P: callback (code)
    P-->>B: session cookie on .polinetwork.org, 302 back to the app
  else session without the permission
    P-->>T: 403
    T-->>B: 403
  else session with the permission
    P-->>T: 202 (+ refreshed cookie)
    T->>K: original request
    K-->>B: response
  end
\`\`\`

1. The app's \`Ingress\` references a Traefik \`forwardAuth\` **Middleware**. Before routing
   the request, Traefik sends its headers to oauth2-proxy at
   \`http://oauth2-proxy.sso.svc.cluster.local:4180/?allowed_groups=<permission>\`.
2. Without a session, oauth2-proxy redirects to PoliNetwork Auth (authorization code
   flow with PKCE). After sign-in, Auth sends the browser back to
   \`https://sso.polinetwork.org/oauth2/callback\`, which sets the session cookie and
   returns the visitor to the page they asked for.
3. With a session, oauth2-proxy checks the permission. It answers \`202\` and Traefik
   forwards the request to the app, or \`403\` and the visitor sees an error page.

All protected apps share **one** client on Auth (*SSO Gateway*) and **one** redirect URI.
Adding an app doesn't touch Auth's application list: it only needs a permission.

## Permissions [#permissions]

The Middleware names the permission in \`allowed_groups\`. oauth2-proxy reads it from the
\`polinetwork_permission_list\` claim, the array version of \`polinetwork_permissions\`, which
it requests with the \`polinetwork:identity\` scope.

- It checks **permissions**, never roles. The \`groups\` claim holds role keys and must not
  be used for access.
- By convention, each app has its own \`<app>:access\` permission (e.g. \`myapp:access\`),
  granted to the roles that should use it. Granting a role a permission is done on Auth,
  not in Git.

## Sessions [#sessions]

- **The cookie.** The session lives in an encrypted, \`HttpOnly\`, \`Secure\` cookie named
  \`__Secure-pn_sso\`, set on \`.polinetwork.org\`. One sign-in covers every protected host.
  Large sessions are split into \`__Secure-pn_sso_0\`, \`_1\`, and so on. Nothing is stored
  server-side, so the two oauth2-proxy replicas are interchangeable.
- **Refresh.** Auth's ID and access tokens last 5 minutes. After 4 minutes, the next
  request makes oauth2-proxy use the refresh token (\`offline_access\`) to get new ones, and
  re-read the permissions. Losing a permission or a role takes effect within about 5
  minutes, without signing out.
- **Rotation.** Auth rotates the refresh token on every use, so the refreshed cookie
  **must** reach the browser. That is what \`addAuthCookiesToResponse\` in the Middleware
  does. Without it, the browser keeps sending a refresh token that has already been used.
- **Lifetime.** The cookie lasts 24 hours. After that, the visitor goes through Auth
  again, usually without typing anything if their Auth session is still active.
- **Sign-out.** \`https://sso.polinetwork.org/oauth2/sign_out\` deletes the cookie. It does
  not end the session on Auth.

## Security notes [#security-notes]

- **Only Traefik may reach a protected app.** The gateway protects the route, not the
  pod. Every app behind it has a \`NetworkPolicy\` that admits only Traefik, or another pod
  in the cluster could call its Service directly. This matters most for apps whose own
  login is disabled.
- **Public routes are explicit.** Only paths matched by an \`Ingress\` without the SSO
  Middleware are public. An \`Ingress\` doesn't expose paths it doesn't match (for example,
  serving a public status page on a separate host from the protected internal dashboard).
- **It fails closed.** If oauth2-proxy is down, protected apps return errors; they don't
  open up.
- **The cookie is a bearer credential.** Browsers send it to every \`*.polinetwork.org\`
  host, including apps not behind the gateway. That is the price of one sign-in for all
  apps; every host on the domain is ours.
- **Forwarded headers.** Traefik's \`web\` entrypoint trusts \`X-Forwarded-*\` from the pod
  network, where \`cloudflared\` runs. oauth2-proxy uses \`X-Forwarded-Proto\` and
  \`X-Forwarded-Host\` to send visitors back to \`https://<host>/...\`, and only to
  \`.polinetwork.org\` hosts (\`--whitelist-domain\`).
- **Rate limits.** Refreshes call Auth's token endpoint from inside the cluster, so they
  count against Auth's shared budget of 60 cluster-internal token requests per minute.
  That's plenty for staff dashboards; don't put a high-traffic public app behind the
  gateway.

## Where things live [#where-things-live]

| What | Where |
|------|-------|
| oauth2-proxy Deployment, Service, Ingress, NetworkPolicy | \`infrastructure/sso/\` |
| Client secret and cookie secret | Key Vault \`kv-pn-infra\`: \`sso-oidc-client-secret\`, \`sso-cookie-secret\` |
| The *SSO Gateway* client | [auth.polinetwork.org/applications](https://auth.polinetwork.org/applications) |
| Trusted forwarded headers | \`infrastructure/traefik/traefik-service.yaml\` (in \`polinetwork-cd#34\`) |
| Per-app Middleware (planned pattern) | \`apps/<namespace>/middleware.yaml\` |

To put an app behind the gateway, follow [Protect an App with SSO](/docs/infrastructure/Guides/protect-an-app-with-sso).
`,a={contents:[{heading:void 0,content:"The shared SSO gateway (`infrastructure/sso`) and Traefik `X-Forwarded-*` trust\ndescribed on this page are tracked in\n`polinetwork-cd#34`\nand are not deployed on `main` yet. Until that PR is merged, apps that need a\nlogin gate run a per-app `oauth2-proxy` instance (see `apps/gatus/` in\n`polinetwork-cd`)."},{heading:`overview`,content:`Some apps have no login of their own, or one we'd rather not maintain.
For those, Traefik asks an **SSO gateway** whether each request may go through. The
gateway signs people in with PoliNetwork Auth and lets
through only people who hold the permission that app requires.`},{heading:`overview`,content:`The gateway uses oauth2-proxy,
planned in \`infrastructure/sso\` in
polinetwork-cd.
It will replace Cloudflare Access for HTTP apps. SSH to the node still goes through
Cloudflare Access for Infrastructure (see Setup).`},{heading:`overview`,content:`Apps that can sign people in with OIDC themselves (Grafana, the Flux Web UI, Vaultwarden,
our own apps) keep doing so with their own client on PoliNetwork Auth. The gateway is for
everything else.`},{heading:`how-a-request-goes-through`,content:"The app's `Ingress` references a Traefik `forwardAuth` **Middleware**. Before routing\nthe request, Traefik sends its headers to oauth2-proxy at\n`http://oauth2-proxy.sso.svc.cluster.local:4180/?allowed_groups=<permission>`."},{heading:`how-a-request-goes-through`,content:`Without a session, oauth2-proxy redirects to PoliNetwork Auth (authorization code
flow with PKCE). After sign-in, Auth sends the browser back to
\`https://sso.polinetwork.org/oauth2/callback\`, which sets the session cookie and
returns the visitor to the page they asked for.`},{heading:`how-a-request-goes-through`,content:"With a session, oauth2-proxy checks the permission. It answers `202` and Traefik\nforwards the request to the app, or `403` and the visitor sees an error page."},{heading:`how-a-request-goes-through`,content:`All protected apps share **one** client on Auth (*SSO Gateway*) and **one** redirect URI.
Adding an app doesn't touch Auth's application list: it only needs a permission.`},{heading:`permissions`,content:"The Middleware names the permission in `allowed_groups`. oauth2-proxy reads it from the\n`polinetwork_permission_list` claim, the array version of `polinetwork_permissions`, which\nit requests with the `polinetwork:identity` scope."},{heading:`permissions`,content:"It checks **permissions**, never roles. The `groups` claim holds role keys and must not\nbe used for access."},{heading:`permissions`,content:"By convention, each app has its own `<app>:access` permission (e.g. `myapp:access`),\ngranted to the roles that should use it. Granting a role a permission is done on Auth,\nnot in Git."},{heading:`sessions`,content:"**The cookie.** The session lives in an encrypted, `HttpOnly`, `Secure` cookie named\n`__Secure-pn_sso`, set on `.polinetwork.org`. One sign-in covers every protected host.\nLarge sessions are split into `__Secure-pn_sso_0`, `_1`, and so on. Nothing is stored\nserver-side, so the two oauth2-proxy replicas are interchangeable."},{heading:`sessions`,content:`**Refresh.** Auth's ID and access tokens last 5 minutes. After 4 minutes, the next
request makes oauth2-proxy use the refresh token (\`offline_access\`) to get new ones, and
re-read the permissions. Losing a permission or a role takes effect within about 5
minutes, without signing out.`},{heading:`sessions`,content:`**Rotation.** Auth rotates the refresh token on every use, so the refreshed cookie
**must** reach the browser. That is what \`addAuthCookiesToResponse\` in the Middleware
does. Without it, the browser keeps sending a refresh token that has already been used.`},{heading:`sessions`,content:`**Lifetime.** The cookie lasts 24 hours. After that, the visitor goes through Auth
again, usually without typing anything if their Auth session is still active.`},{heading:`sessions`,content:"**Sign-out.** `https://sso.polinetwork.org/oauth2/sign_out` deletes the cookie. It does\nnot end the session on Auth."},{heading:`security-notes`,content:`**Only Traefik may reach a protected app.** The gateway protects the route, not the
pod. Every app behind it has a \`NetworkPolicy\` that admits only Traefik, or another pod
in the cluster could call its Service directly. This matters most for apps whose own
login is disabled.`},{heading:`security-notes`,content:"**Public routes are explicit.** Only paths matched by an `Ingress` without the SSO\nMiddleware are public. An `Ingress` doesn't expose paths it doesn't match (for example,\nserving a public status page on a separate host from the protected internal dashboard)."},{heading:`security-notes`,content:`**It fails closed.** If oauth2-proxy is down, protected apps return errors; they don't
open up.`},{heading:`security-notes`,content:`**The cookie is a bearer credential.** Browsers send it to every \`*.polinetwork.org\`
host, including apps not behind the gateway. That is the price of one sign-in for all
apps; every host on the domain is ours.`},{heading:`security-notes`,content:"**Forwarded headers.** Traefik's `web` entrypoint trusts `X-Forwarded-*` from the pod\nnetwork, where `cloudflared` runs. oauth2-proxy uses `X-Forwarded-Proto` and\n`X-Forwarded-Host` to send visitors back to `https://<host>/...`, and only to\n`.polinetwork.org` hosts (`--whitelist-domain`)."},{heading:`security-notes`,content:`**Rate limits.** Refreshes call Auth's token endpoint from inside the cluster, so they
count against Auth's shared budget of 60 cluster-internal token requests per minute.
That's plenty for staff dashboards; don't put a high-traffic public app behind the
gateway.`},{heading:`where-things-live`,content:`| What                                                     | Where                 |
| -------------------------------------------------------- | --------------------- |
| oauth2-proxy Deployment, Service, Ingress, NetworkPolicy | \`infrastructure/sso/\` |`,table:`table-0`},{heading:`where-things-live`,content:"| What                            | Where                                                                  |\n| ------------------------------- | ---------------------------------------------------------------------- |\n| Client secret and cookie secret | Key Vault `kv-pn-infra`: `sso-oidc-client-secret`, `sso-cookie-secret` |",table:`table-0`},{heading:`where-things-live`,content:`| What                     | Where                             |
| ------------------------ | --------------------------------- |
| The *SSO Gateway* client | auth.polinetwork.org/applications |`,table:`table-0`},{heading:`where-things-live`,content:"| What                      | Where                                                                  |\n| ------------------------- | ---------------------------------------------------------------------- |\n| Trusted forwarded headers | `infrastructure/traefik/traefik-service.yaml` (in `polinetwork-cd#34`) |",table:`table-0`},{heading:`where-things-live`,content:`| What                                 | Where                              |
| ------------------------------------ | ---------------------------------- |
| Per-app Middleware (planned pattern) | \`apps/<namespace>/middleware.yaml\` |`,table:`table-0`},{heading:`where-things-live`,content:`To put an app behind the gateway, follow Protect an App with SSO.`}],headings:[{id:`overview`,content:`Overview`},{id:`how-a-request-goes-through`,content:`How a request goes through`},{id:`permissions`,content:`Permissions`},{id:`sessions`,content:`Sessions`},{id:`security-notes`,content:`Security notes`},{id:`where-things-live`,content:`Where things live`}]},o=[{depth:2,url:`#overview`,title:(0,n.jsx)(n.Fragment,{children:`Overview`})},{depth:2,url:`#how-a-request-goes-through`,title:(0,n.jsx)(n.Fragment,{children:`How a request goes through`})},{depth:2,url:`#permissions`,title:(0,n.jsx)(n.Fragment,{children:`Permissions`})},{depth:2,url:`#sessions`,title:(0,n.jsx)(n.Fragment,{children:`Sessions`})},{depth:2,url:`#security-notes`,title:(0,n.jsx)(n.Fragment,{children:`Security notes`})},{depth:2,url:`#where-things-live`,title:(0,n.jsx)(n.Fragment,{children:`Where things live`})}];function s(e){let t={a:`a`,code:`code`,em:`em`,h2:`h2`,li:`li`,ol:`ol`,p:`p`,strong:`strong`,table:`table`,tbody:`tbody`,td:`td`,th:`th`,thead:`thead`,tr:`tr`,ul:`ul`,...e.components},{Callout:r,Mermaid:i}=t;return r||l(`Callout`,!0),i||l(`Mermaid`,!0),(0,n.jsxs)(n.Fragment,{children:[(0,n.jsx)(r,{type:`warning`,title:`Not deployed yet`,children:(0,n.jsxs)(t.p,{children:[`The shared SSO gateway (`,(0,n.jsx)(t.code,{children:`infrastructure/sso`}),`) and Traefik `,(0,n.jsx)(t.code,{children:`X-Forwarded-*`}),` trust
described on this page are tracked in
`,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/polinetwork-cd/pull/34`,children:(0,n.jsx)(t.code,{children:`polinetwork-cd#34`})}),`
and are not deployed on `,(0,n.jsx)(t.code,{children:`main`}),` yet. Until that PR is merged, apps that need a
login gate run a per-app `,(0,n.jsx)(t.code,{children:`oauth2-proxy`}),` instance (see `,(0,n.jsx)(t.code,{children:`apps/gatus/`}),` in
`,(0,n.jsx)(t.code,{children:`polinetwork-cd`}),`).`]})}),`
`,(0,n.jsx)(t.h2,{id:`overview`,children:`Overview`}),`
`,(0,n.jsxs)(t.p,{children:[`Some apps have no login of their own, or one we'd rather not maintain.
For those, Traefik asks an `,(0,n.jsx)(t.strong,{children:`SSO gateway`}),` whether each request may go through. The
gateway signs people in with `,(0,n.jsx)(t.a,{href:`https://auth.polinetwork.org`,children:`PoliNetwork Auth`}),` and lets
through only people who hold the permission that app requires.`]}),`
`,(0,n.jsxs)(t.p,{children:[`The gateway uses `,(0,n.jsx)(t.a,{href:`https://oauth2-proxy.github.io/oauth2-proxy/`,children:`oauth2-proxy`}),`,
planned in `,(0,n.jsx)(t.code,{children:`infrastructure/sso`}),` in
`,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/polinetwork-cd`,children:`polinetwork-cd`}),`.
It will replace Cloudflare Access for HTTP apps. SSH to the node still goes through
Cloudflare Access for Infrastructure (see `,(0,n.jsx)(t.a,{href:`/docs/infrastructure/getting-started/setup`,children:`Setup`}),`).`]}),`
`,(0,n.jsx)(r,{type:`info`,title:`Apps with their own OIDC login`,children:(0,n.jsx)(t.p,{children:`Apps that can sign people in with OIDC themselves (Grafana, the Flux Web UI, Vaultwarden,
our own apps) keep doing so with their own client on PoliNetwork Auth. The gateway is for
everything else.`})}),`
`,(0,n.jsx)(t.h2,{id:`how-a-request-goes-through`,children:`How a request goes through`}),`
`,(0,n.jsx)(i,{chart:`sequenceDiagram
  participant B as Browser
  participant T as Traefik
  participant P as oauth2-proxy (sso)
  participant A as auth.polinetwork.org
  participant K as App
  B->>T: GET https://myapp.polinetwork.org/
  T->>P: forwardAuth: /?allowed_groups=myapp:access
  alt no session
    P-->>T: 302 to auth.polinetwork.org
    T-->>B: 302
    B->>A: sign in
    A-->>B: 302 to sso.polinetwork.org/oauth2/callback
    B->>P: callback (code)
    P-->>B: session cookie on .polinetwork.org, 302 back to the app
  else session without the permission
    P-->>T: 403
    T-->>B: 403
  else session with the permission
    P-->>T: 202 (+ refreshed cookie)
    T->>K: original request
    K-->>B: response
  end`}),`
`,(0,n.jsxs)(t.ol,{children:[`
`,(0,n.jsxs)(t.li,{children:[`The app's `,(0,n.jsx)(t.code,{children:`Ingress`}),` references a Traefik `,(0,n.jsx)(t.code,{children:`forwardAuth`}),` `,(0,n.jsx)(t.strong,{children:`Middleware`}),`. Before routing
the request, Traefik sends its headers to oauth2-proxy at
`,(0,n.jsx)(t.code,{children:`http://oauth2-proxy.sso.svc.cluster.local:4180/?allowed_groups=<permission>`}),`.`]}),`
`,(0,n.jsxs)(t.li,{children:[`Without a session, oauth2-proxy redirects to PoliNetwork Auth (authorization code
flow with PKCE). After sign-in, Auth sends the browser back to
`,(0,n.jsx)(t.code,{children:`https://sso.polinetwork.org/oauth2/callback`}),`, which sets the session cookie and
returns the visitor to the page they asked for.`]}),`
`,(0,n.jsxs)(t.li,{children:[`With a session, oauth2-proxy checks the permission. It answers `,(0,n.jsx)(t.code,{children:`202`}),` and Traefik
forwards the request to the app, or `,(0,n.jsx)(t.code,{children:`403`}),` and the visitor sees an error page.`]}),`
`]}),`
`,(0,n.jsxs)(t.p,{children:[`All protected apps share `,(0,n.jsx)(t.strong,{children:`one`}),` client on Auth (`,(0,n.jsx)(t.em,{children:`SSO Gateway`}),`) and `,(0,n.jsx)(t.strong,{children:`one`}),` redirect URI.
Adding an app doesn't touch Auth's application list: it only needs a permission.`]}),`
`,(0,n.jsx)(t.h2,{id:`permissions`,children:`Permissions`}),`
`,(0,n.jsxs)(t.p,{children:[`The Middleware names the permission in `,(0,n.jsx)(t.code,{children:`allowed_groups`}),`. oauth2-proxy reads it from the
`,(0,n.jsx)(t.code,{children:`polinetwork_permission_list`}),` claim, the array version of `,(0,n.jsx)(t.code,{children:`polinetwork_permissions`}),`, which
it requests with the `,(0,n.jsx)(t.code,{children:`polinetwork:identity`}),` scope.`]}),`
`,(0,n.jsxs)(t.ul,{children:[`
`,(0,n.jsxs)(t.li,{children:[`It checks `,(0,n.jsx)(t.strong,{children:`permissions`}),`, never roles. The `,(0,n.jsx)(t.code,{children:`groups`}),` claim holds role keys and must not
be used for access.`]}),`
`,(0,n.jsxs)(t.li,{children:[`By convention, each app has its own `,(0,n.jsx)(t.code,{children:`<app>:access`}),` permission (e.g. `,(0,n.jsx)(t.code,{children:`myapp:access`}),`),
granted to the roles that should use it. Granting a role a permission is done on Auth,
not in Git.`]}),`
`]}),`
`,(0,n.jsx)(t.h2,{id:`sessions`,children:`Sessions`}),`
`,(0,n.jsxs)(t.ul,{children:[`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`The cookie.`}),` The session lives in an encrypted, `,(0,n.jsx)(t.code,{children:`HttpOnly`}),`, `,(0,n.jsx)(t.code,{children:`Secure`}),` cookie named
`,(0,n.jsx)(t.code,{children:`__Secure-pn_sso`}),`, set on `,(0,n.jsx)(t.code,{children:`.polinetwork.org`}),`. One sign-in covers every protected host.
Large sessions are split into `,(0,n.jsx)(t.code,{children:`__Secure-pn_sso_0`}),`, `,(0,n.jsx)(t.code,{children:`_1`}),`, and so on. Nothing is stored
server-side, so the two oauth2-proxy replicas are interchangeable.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`Refresh.`}),` Auth's ID and access tokens last 5 minutes. After 4 minutes, the next
request makes oauth2-proxy use the refresh token (`,(0,n.jsx)(t.code,{children:`offline_access`}),`) to get new ones, and
re-read the permissions. Losing a permission or a role takes effect within about 5
minutes, without signing out.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`Rotation.`}),` Auth rotates the refresh token on every use, so the refreshed cookie
`,(0,n.jsx)(t.strong,{children:`must`}),` reach the browser. That is what `,(0,n.jsx)(t.code,{children:`addAuthCookiesToResponse`}),` in the Middleware
does. Without it, the browser keeps sending a refresh token that has already been used.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`Lifetime.`}),` The cookie lasts 24 hours. After that, the visitor goes through Auth
again, usually without typing anything if their Auth session is still active.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`Sign-out.`}),` `,(0,n.jsx)(t.code,{children:`https://sso.polinetwork.org/oauth2/sign_out`}),` deletes the cookie. It does
not end the session on Auth.`]}),`
`]}),`
`,(0,n.jsx)(t.h2,{id:`security-notes`,children:`Security notes`}),`
`,(0,n.jsxs)(t.ul,{children:[`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`Only Traefik may reach a protected app.`}),` The gateway protects the route, not the
pod. Every app behind it has a `,(0,n.jsx)(t.code,{children:`NetworkPolicy`}),` that admits only Traefik, or another pod
in the cluster could call its Service directly. This matters most for apps whose own
login is disabled.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`Public routes are explicit.`}),` Only paths matched by an `,(0,n.jsx)(t.code,{children:`Ingress`}),` without the SSO
Middleware are public. An `,(0,n.jsx)(t.code,{children:`Ingress`}),` doesn't expose paths it doesn't match (for example,
serving a public status page on a separate host from the protected internal dashboard).`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`It fails closed.`}),` If oauth2-proxy is down, protected apps return errors; they don't
open up.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`The cookie is a bearer credential.`}),` Browsers send it to every `,(0,n.jsx)(t.code,{children:`*.polinetwork.org`}),`
host, including apps not behind the gateway. That is the price of one sign-in for all
apps; every host on the domain is ours.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`Forwarded headers.`}),` Traefik's `,(0,n.jsx)(t.code,{children:`web`}),` entrypoint trusts `,(0,n.jsx)(t.code,{children:`X-Forwarded-*`}),` from the pod
network, where `,(0,n.jsx)(t.code,{children:`cloudflared`}),` runs. oauth2-proxy uses `,(0,n.jsx)(t.code,{children:`X-Forwarded-Proto`}),` and
`,(0,n.jsx)(t.code,{children:`X-Forwarded-Host`}),` to send visitors back to `,(0,n.jsx)(t.code,{children:`https://<host>/...`}),`, and only to
`,(0,n.jsx)(t.code,{children:`.polinetwork.org`}),` hosts (`,(0,n.jsx)(t.code,{children:`--whitelist-domain`}),`).`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.strong,{children:`Rate limits.`}),` Refreshes call Auth's token endpoint from inside the cluster, so they
count against Auth's shared budget of 60 cluster-internal token requests per minute.
That's plenty for staff dashboards; don't put a high-traffic public app behind the
gateway.`]}),`
`]}),`
`,(0,n.jsx)(t.h2,{id:`where-things-live`,children:`Where things live`}),`
`,(0,n.jsxs)(t.table,{children:[(0,n.jsx)(t.thead,{children:(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.th,{children:`What`}),(0,n.jsx)(t.th,{children:`Where`})]})}),(0,n.jsxs)(t.tbody,{children:[(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:`oauth2-proxy Deployment, Service, Ingress, NetworkPolicy`}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.code,{children:`infrastructure/sso/`})})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:`Client secret and cookie secret`}),(0,n.jsxs)(t.td,{children:[`Key Vault `,(0,n.jsx)(t.code,{children:`kv-pn-infra`}),`: `,(0,n.jsx)(t.code,{children:`sso-oidc-client-secret`}),`, `,(0,n.jsx)(t.code,{children:`sso-cookie-secret`})]})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsxs)(t.td,{children:[`The `,(0,n.jsx)(t.em,{children:`SSO Gateway`}),` client`]}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.a,{href:`https://auth.polinetwork.org/applications`,children:`auth.polinetwork.org/applications`})})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:`Trusted forwarded headers`}),(0,n.jsxs)(t.td,{children:[(0,n.jsx)(t.code,{children:`infrastructure/traefik/traefik-service.yaml`}),` (in `,(0,n.jsx)(t.code,{children:`polinetwork-cd#34`}),`)`]})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:`Per-app Middleware (planned pattern)`}),(0,n.jsx)(t.td,{children:(0,n.jsx)(t.code,{children:`apps/<namespace>/middleware.yaml`})})]})]})]}),`
`,(0,n.jsxs)(t.p,{children:[`To put an app behind the gateway, follow `,(0,n.jsx)(t.a,{href:`/docs/infrastructure/Guides/protect-an-app-with-sso`,children:`Protect an App with SSO`}),`.`]})]})}function c(e={}){let{wrapper:t}=e.components||{};return t?(0,n.jsx)(t,{...e,children:(0,n.jsx)(s,{...e})}):s(e)}function l(e,t){throw Error(`Expected `+(t?`component`:`object`)+" `"+e+"` to be defined: you likely forgot to import, pass, or provide it.")}export{i as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};