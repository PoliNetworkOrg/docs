import{i as e}from"./rolldown-runtime-Dd_uD5pT.js";import{t}from"./jsx-runtime-DREnUpxT.js";var n=e(t()),r={title:`Protect an App with SSO`,description:`Planned procedure for putting an app without native OIDC behind the shared PoliNetwork Auth SSO gateway.`},i=`<Callout type="warning" title="Not deployed yet">

The shared SSO gateway (\`infrastructure-sso\`) is tracked in
[\`polinetwork-cd#34\`](https://github.com/PoliNetworkOrg/polinetwork-cd/pull/34)
and is not deployed on \`main\` yet. **Do not follow this guide until that PR is
merged**—adding \`dependsOn: infrastructure-sso\` will prevent Flux from
reconciling your app. For the pattern currently running in production, see the
per-app \`oauth2-proxy\` setup in \`apps/gatus/\` in \`polinetwork-cd\`.

</Callout>

## Introduction [#introduction]

This guide puts an app behind the [SSO gateway](/docs/infrastructure/getting-started/cloud-infrastructure/sso):
visitors sign in with PoliNetwork Auth, and only people with a given permission get
through. Use it for apps without an OIDC login of their own. If the app supports OIDC,
give it its own client on Auth instead.

It assumes the app is already deployed and published on a domain
(see [Deploy a New App](/docs/infrastructure/Guides/deploy-a-new-app)). In the examples,
the namespace is \`<k8s-namespace>\` and the permission is \`<app>:access\`.

## Procedure [#procedure]

1. [Create the permission](#create-the-permission) on Auth
2. [Add the Middleware](#add-the-middleware)
3. [Use it from the Ingress](#use-it-from-the-ingress)
4. [Admit only Traefik](#admit-only-traefik)
5. Open a PR into polinetwork-cd, wait for CI, merge
6. [Check it](#check-it), and only then disable the app's own login if you want to

### Create the permission [#create-the-permission]

On [auth.polinetwork.org](https://auth.polinetwork.org), under *Access → Permissions*,
create a permission named \`<app>:access\` (e.g. \`myapp:access\`). Then grant it to the roles
that should use the app, under *Access → Roles*.

You need \`idp:permissions:write\` and \`idp:roles:write\` for this; ask an IdP Admin (through the [IT team](/docs/intro#contacts)) otherwise. No new application
is needed: every app behind the gateway shares the *SSO Gateway* client.

### Add the Middleware [#add-the-middleware]

\`\`\`yaml title="apps/<k8s-namespace>/middleware.yaml"
apiVersion: traefik.io/v1alpha1
kind: Middleware
metadata:
  name: sso
spec:
  forwardAuth:
    address: http://oauth2-proxy.sso.svc.cluster.local:4180/?allowed_groups=<app>:access
    trustForwardHeader: true
    authResponseHeaders:
      - X-Auth-Request-User
      - X-Auth-Request-Email
      - X-Auth-Request-Preferred-Username
    addAuthCookiesToResponse:
      - __Secure-pn_sso
      - __Secure-pn_sso_0
      - __Secure-pn_sso_1
      - __Secure-pn_sso_2
    maxResponseBodySize: 1048576
\`\`\`

Change only the permission in \`address\`. The rest is the same for every app:

- \`trustForwardHeader\` passes the \`https\` scheme and the host to oauth2-proxy, so visitors
  come back to the right page after signing in.
- \`authResponseHeaders\` tells the app who is signed in: \`X-Auth-Request-User\` and
  \`X-Auth-Request-Email\` both carry the person's email address. Trust these identity
  headers only on requests that passed through the ForwardAuth Middleware, where Traefik
  removes client supplied values and copies the auth response values. The \`NetworkPolicy\`
  below does not protect public \`Ingress\` paths; strip all of these headers from public
  requests before forwarding them to the app. If you allow other pods to call the app
  directly, ensure the app cannot accept forged identity headers from those pods.
- \`addAuthCookiesToResponse\` sends the refreshed session cookie back to the browser.
  **Don't remove it**: without it, sessions break after about 4 minutes.

<Callout type="note" title="One permission per Middleware">

\`allowed_groups\` takes a comma-separated list, and **any one** permission is enough
(\`?allowed_groups=a:access,b:access\`). For different rules on different paths, add one
Middleware per rule, with one \`Ingress\` each.

</Callout>

Add the file to \`apps/<k8s-namespace>/kustomization.yaml\`, and make the app's Flux
Kustomization in \`clusters/k3s/apps/<k8s-namespace>.yaml\` wait for the gateway:

\`\`\`yaml title="clusters/k3s/apps/<k8s-namespace>.yaml"
  dependsOn:
    - name: infrastructure-secret-stores
    - name: infrastructure-storage
    - name: infrastructure-traefik
    # [!code ++]
    - name: infrastructure-sso
\`\`\`

### Use it from the Ingress [#use-it-from-the-ingress]

Reference the Middleware as \`<k8s-namespace>-<name>@kubernetescrd\`:

\`\`\`yaml title="apps/<k8s-namespace>/ingress.yaml"
metadata:
  name: <app>
  annotations:
    traefik.ingress.kubernetes.io/router.entrypoints: web
    # [!code ++]
    traefik.ingress.kubernetes.io/router.middlewares: <k8s-namespace>-sso@kubernetescrd
\`\`\`

The annotation applies to every host and path of that \`Ingress\`. Anything that must stay
public (a status page, a webhook, a health endpoint) goes in a **separate** \`Ingress\`
without the SSO Middleware. List only the paths intended to be public—for example,
keeping an internal dashboard protected on one host while serving a public status page
on another.

### Admit only Traefik [#admit-only-traefik]

The gateway protects the route, not the pod. Add a \`NetworkPolicy\` so nothing else in the
cluster can call the app's Service directly:

\`\`\`yaml title="apps/<k8s-namespace>/network-policy.yaml"
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-traefik
spec:
  podSelector:
    matchLabels:
      app: <app>
  policyTypes: [Ingress]
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: kube-system
          podSelector:
            matchLabels:
              app.kubernetes.io/name: traefik
      ports:
        - port: <port>
          protocol: TCP
\`\`\`

If other pods legitimately call the app (e.g. Prometheus scraping it), add them as further
\`from\` entries.

<Callout type="warning" title="Disabling the app's own login">

Turn off the app's built-in login only once all of the following hold. Otherwise anyone
who reaches the app is an admin.

- The \`NetworkPolicy\` is applied.
- Every public \`Ingress\` lists only public paths.
- You have checked the gateway in a private window.

</Callout>

### Check it [#check-it]

In a private window:

1. Open the app. You should land on \`auth.polinetwork.org\`, and after signing in, back on
   the page you opened.
2. Sign in with an account **without** the permission: you should get \`403 Forbidden\`.
3. Stay on the app for more than 5 minutes and keep using it: you shouldn't be sent back
   to Auth.

## Troubleshooting [#troubleshooting]

| Symptom | Likely cause |
|---------|--------------|
| \`403\` for everyone | The permission isn't granted to your role, or its name differs from \`allowed_groups\`. Check *Access → Roles* on Auth. |
| Back to the app on \`http://\` after sign-in | \`trustForwardHeader: true\` is missing from the Middleware. |
| Sent back to Auth every few minutes | \`addAuthCookiesToResponse\` is missing or doesn't list \`__Secure-pn_sso\`. |
| \`404\` on the app | The Middleware name or namespace in the annotation is wrong: Traefik drops the route. Check Traefik's logs in \`kube-system\`. |
| \`500\` on every protected app | oauth2-proxy is down: check \`kubectl get pods -n sso\` and the \`infrastructure-sso\` Kustomization in the Flux Web UI. |
`,a={contents:[{heading:void 0,content:"The shared SSO gateway (`infrastructure-sso`) is tracked in\n`polinetwork-cd#34`\nand is not deployed on `main` yet. **Do not follow this guide until that PR is\nmerged**—adding `dependsOn: infrastructure-sso` will prevent Flux from\nreconciling your app. For the pattern currently running in production, see the\nper-app `oauth2-proxy` setup in `apps/gatus/` in `polinetwork-cd`."},{heading:`introduction`,content:`This guide puts an app behind the SSO gateway:
visitors sign in with PoliNetwork Auth, and only people with a given permission get
through. Use it for apps without an OIDC login of their own. If the app supports OIDC,
give it its own client on Auth instead.`},{heading:`introduction`,content:"It assumes the app is already deployed and published on a domain\n(see Deploy a New App). In the examples,\nthe namespace is `<k8s-namespace>` and the permission is `<app>:access`."},{heading:`procedure`,content:`Create the permission on Auth`},{heading:`procedure`,content:`Add the Middleware`},{heading:`procedure`,content:`Use it from the Ingress`},{heading:`procedure`,content:`Admit only Traefik`},{heading:`procedure`,content:`Open a PR into polinetwork-cd, wait for CI, merge`},{heading:`procedure`,content:`Check it, and only then disable the app's own login if you want to`},{heading:`create-the-permission`,content:"On auth.polinetwork.org, under *Access → Permissions*,\ncreate a permission named `<app>:access` (e.g. `myapp:access`). Then grant it to the roles\nthat should use the app, under *Access → Roles*."},{heading:`create-the-permission`,content:"You need `idp:permissions:write` and `idp:roles:write` for this; ask an IdP Admin (through the IT team) otherwise. No new application\nis needed: every app behind the gateway shares the *SSO Gateway* client."},{heading:`add-the-middleware`,content:"Change only the permission in `address`. The rest is the same for every app:"},{heading:`add-the-middleware`,content:"`trustForwardHeader` passes the `https` scheme and the host to oauth2-proxy, so visitors\ncome back to the right page after signing in."},{heading:`add-the-middleware`,content:"`authResponseHeaders` tells the app who is signed in: `X-Auth-Request-User` and\n`X-Auth-Request-Email` both carry the person's email address. Trust these identity\nheaders only on requests that passed through the ForwardAuth Middleware, where Traefik\nremoves client supplied values and copies the auth response values. The `NetworkPolicy`\nbelow does not protect public `Ingress` paths; strip all of these headers from public\nrequests before forwarding them to the app. If you allow other pods to call the app\ndirectly, ensure the app cannot accept forged identity headers from those pods."},{heading:`add-the-middleware`,content:"`addAuthCookiesToResponse` sends the refreshed session cookie back to the browser.\n**Don't remove it**: without it, sessions break after about 4 minutes."},{heading:`add-the-middleware`,content:"`allowed_groups` takes a comma-separated list, and **any one** permission is enough\n(`?allowed_groups=a:access,b:access`). For different rules on different paths, add one\nMiddleware per rule, with one `Ingress` each."},{heading:`add-the-middleware`,content:"Add the file to `apps/<k8s-namespace>/kustomization.yaml`, and make the app's Flux\nKustomization in `clusters/k3s/apps/<k8s-namespace>.yaml` wait for the gateway:"},{heading:`use-it-from-the-ingress`,content:"Reference the Middleware as `<k8s-namespace>-<name>@kubernetescrd`:"},{heading:`use-it-from-the-ingress`,content:`The annotation applies to every host and path of that \`Ingress\`. Anything that must stay
public (a status page, a webhook, a health endpoint) goes in a **separate** \`Ingress\`
without the SSO Middleware. List only the paths intended to be public—for example,
keeping an internal dashboard protected on one host while serving a public status page
on another.`},{heading:`admit-only-traefik`,content:"The gateway protects the route, not the pod. Add a `NetworkPolicy` so nothing else in the\ncluster can call the app's Service directly:"},{heading:`admit-only-traefik`,content:"If other pods legitimately call the app (e.g. Prometheus scraping it), add them as further\n`from` entries."},{heading:`admit-only-traefik`,content:`Turn off the app's built-in login only once all of the following hold. Otherwise anyone
who reaches the app is an admin.`},{heading:`admit-only-traefik`,content:"The `NetworkPolicy` is applied."},{heading:`admit-only-traefik`,content:"Every public `Ingress` lists only public paths."},{heading:`admit-only-traefik`,content:`You have checked the gateway in a private window.`},{heading:`check-it`,content:`In a private window:`},{heading:`check-it`,content:"Open the app. You should land on `auth.polinetwork.org`, and after signing in, back on\nthe page you opened."},{heading:`check-it`,content:"Sign in with an account **without** the permission: you should get `403 Forbidden`."},{heading:`check-it`,content:`Stay on the app for more than 5 minutes and keep using it: you shouldn't be sent back
to Auth.`},{heading:`troubleshooting`,content:"| Symptom            | Likely cause                                                                                                          |\n| ------------------ | --------------------------------------------------------------------------------------------------------------------- |\n| `403` for everyone | The permission isn't granted to your role, or its name differs from `allowed_groups`. Check *Access → Roles* on Auth. |",table:`table-0`},{heading:`troubleshooting`,content:"| Symptom                                    | Likely cause                                               |\n| ------------------------------------------ | ---------------------------------------------------------- |\n| Back to the app on `http://` after sign-in | `trustForwardHeader: true` is missing from the Middleware. |",table:`table-0`},{heading:`troubleshooting`,content:"| Symptom                             | Likely cause                                                             |\n| ----------------------------------- | ------------------------------------------------------------------------ |\n| Sent back to Auth every few minutes | `addAuthCookiesToResponse` is missing or doesn't list `__Secure-pn_sso`. |",table:`table-0`},{heading:`troubleshooting`,content:"| Symptom          | Likely cause                                                                                                                 |\n| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |\n| `404` on the app | The Middleware name or namespace in the annotation is wrong: Traefik drops the route. Check Traefik's logs in `kube-system`. |",table:`table-0`},{heading:`troubleshooting`,content:"| Symptom                      | Likely cause                                                                                                         |\n| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |\n| `500` on every protected app | oauth2-proxy is down: check `kubectl get pods -n sso` and the `infrastructure-sso` Kustomization in the Flux Web UI. |",table:`table-0`}],headings:[{id:`introduction`,content:`Introduction`},{id:`procedure`,content:`Procedure`},{id:`create-the-permission`,content:`Create the permission`},{id:`add-the-middleware`,content:`Add the Middleware`},{id:`use-it-from-the-ingress`,content:`Use it from the Ingress`},{id:`admit-only-traefik`,content:`Admit only Traefik`},{id:`check-it`,content:`Check it`},{id:`troubleshooting`,content:`Troubleshooting`}]},o=[{depth:2,url:`#introduction`,title:(0,n.jsx)(n.Fragment,{children:`Introduction`})},{depth:2,url:`#procedure`,title:(0,n.jsx)(n.Fragment,{children:`Procedure`})},{depth:3,url:`#create-the-permission`,title:(0,n.jsx)(n.Fragment,{children:`Create the permission`})},{depth:3,url:`#add-the-middleware`,title:(0,n.jsx)(n.Fragment,{children:`Add the Middleware`})},{depth:3,url:`#use-it-from-the-ingress`,title:(0,n.jsx)(n.Fragment,{children:`Use it from the Ingress`})},{depth:3,url:`#admit-only-traefik`,title:(0,n.jsx)(n.Fragment,{children:`Admit only Traefik`})},{depth:3,url:`#check-it`,title:(0,n.jsx)(n.Fragment,{children:`Check it`})},{depth:2,url:`#troubleshooting`,title:(0,n.jsx)(n.Fragment,{children:`Troubleshooting`})}];function s(e){let t={a:`a`,code:`code`,em:`em`,h2:`h2`,h3:`h3`,li:`li`,ol:`ol`,p:`p`,pre:`pre`,span:`span`,strong:`strong`,table:`table`,tbody:`tbody`,td:`td`,th:`th`,thead:`thead`,tr:`tr`,ul:`ul`,...e.components},{Callout:r}=t;return r||l(`Callout`,!0),(0,n.jsxs)(n.Fragment,{children:[(0,n.jsx)(r,{type:`warning`,title:`Not deployed yet`,children:(0,n.jsxs)(t.p,{children:[`The shared SSO gateway (`,(0,n.jsx)(t.code,{children:`infrastructure-sso`}),`) is tracked in
`,(0,n.jsx)(t.a,{href:`https://github.com/PoliNetworkOrg/polinetwork-cd/pull/34`,children:(0,n.jsx)(t.code,{children:`polinetwork-cd#34`})}),`
and is not deployed on `,(0,n.jsx)(t.code,{children:`main`}),` yet. `,(0,n.jsx)(t.strong,{children:`Do not follow this guide until that PR is
merged`}),`—adding `,(0,n.jsx)(t.code,{children:`dependsOn: infrastructure-sso`}),` will prevent Flux from
reconciling your app. For the pattern currently running in production, see the
per-app `,(0,n.jsx)(t.code,{children:`oauth2-proxy`}),` setup in `,(0,n.jsx)(t.code,{children:`apps/gatus/`}),` in `,(0,n.jsx)(t.code,{children:`polinetwork-cd`}),`.`]})}),`
`,(0,n.jsx)(t.h2,{id:`introduction`,children:`Introduction`}),`
`,(0,n.jsxs)(t.p,{children:[`This guide puts an app behind the `,(0,n.jsx)(t.a,{href:`/docs/infrastructure/getting-started/cloud-infrastructure/sso`,children:`SSO gateway`}),`:
visitors sign in with PoliNetwork Auth, and only people with a given permission get
through. Use it for apps without an OIDC login of their own. If the app supports OIDC,
give it its own client on Auth instead.`]}),`
`,(0,n.jsxs)(t.p,{children:[`It assumes the app is already deployed and published on a domain
(see `,(0,n.jsx)(t.a,{href:`/docs/infrastructure/Guides/deploy-a-new-app`,children:`Deploy a New App`}),`). In the examples,
the namespace is `,(0,n.jsx)(t.code,{children:`<k8s-namespace>`}),` and the permission is `,(0,n.jsx)(t.code,{children:`<app>:access`}),`.`]}),`
`,(0,n.jsx)(t.h2,{id:`procedure`,children:`Procedure`}),`
`,(0,n.jsxs)(t.ol,{children:[`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.a,{href:`#create-the-permission`,children:`Create the permission`}),` on Auth`]}),`
`,(0,n.jsx)(t.li,{children:(0,n.jsx)(t.a,{href:`#add-the-middleware`,children:`Add the Middleware`})}),`
`,(0,n.jsx)(t.li,{children:(0,n.jsx)(t.a,{href:`#use-it-from-the-ingress`,children:`Use it from the Ingress`})}),`
`,(0,n.jsx)(t.li,{children:(0,n.jsx)(t.a,{href:`#admit-only-traefik`,children:`Admit only Traefik`})}),`
`,(0,n.jsx)(t.li,{children:`Open a PR into polinetwork-cd, wait for CI, merge`}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.a,{href:`#check-it`,children:`Check it`}),`, and only then disable the app's own login if you want to`]}),`
`]}),`
`,(0,n.jsx)(t.h3,{id:`create-the-permission`,children:`Create the permission`}),`
`,(0,n.jsxs)(t.p,{children:[`On `,(0,n.jsx)(t.a,{href:`https://auth.polinetwork.org`,children:`auth.polinetwork.org`}),`, under `,(0,n.jsx)(t.em,{children:`Access → Permissions`}),`,
create a permission named `,(0,n.jsx)(t.code,{children:`<app>:access`}),` (e.g. `,(0,n.jsx)(t.code,{children:`myapp:access`}),`). Then grant it to the roles
that should use the app, under `,(0,n.jsx)(t.em,{children:`Access → Roles`}),`.`]}),`
`,(0,n.jsxs)(t.p,{children:[`You need `,(0,n.jsx)(t.code,{children:`idp:permissions:write`}),` and `,(0,n.jsx)(t.code,{children:`idp:roles:write`}),` for this; ask an IdP Admin (through the `,(0,n.jsx)(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),`) otherwise. No new application
is needed: every app behind the gateway shares the `,(0,n.jsx)(t.em,{children:`SSO Gateway`}),` client.`]}),`
`,(0,n.jsx)(t.h3,{id:`add-the-middleware`,children:`Add the Middleware`}),`
`,(0,n.jsx)(n.Fragment,{children:(0,n.jsx)(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`apps/<k8s-namespace>/middleware.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:(0,n.jsxs)(t.code,{children:[(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`traefik.io/v1alpha1`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Middleware`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`sso`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`spec`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  forwardAuth`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    address`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`http://oauth2-proxy.sso.svc.cluster.local:4180/?allowed_groups=<app>:access`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    trustForwardHeader`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`true`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    authResponseHeaders`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`      - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`X-Auth-Request-User`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`      - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`X-Auth-Request-Email`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`      - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`X-Auth-Request-Preferred-Username`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    addAuthCookiesToResponse`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`      - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`__Secure-pn_sso`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`      - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`__Secure-pn_sso_0`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`      - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`__Secure-pn_sso_1`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`      - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`__Secure-pn_sso_2`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    maxResponseBodySize`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`1048576`})]})]})})}),`
`,(0,n.jsxs)(t.p,{children:[`Change only the permission in `,(0,n.jsx)(t.code,{children:`address`}),`. The rest is the same for every app:`]}),`
`,(0,n.jsxs)(t.ul,{children:[`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.code,{children:`trustForwardHeader`}),` passes the `,(0,n.jsx)(t.code,{children:`https`}),` scheme and the host to oauth2-proxy, so visitors
come back to the right page after signing in.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.code,{children:`authResponseHeaders`}),` tells the app who is signed in: `,(0,n.jsx)(t.code,{children:`X-Auth-Request-User`}),` and
`,(0,n.jsx)(t.code,{children:`X-Auth-Request-Email`}),` both carry the person's email address. Trust these identity
headers only on requests that passed through the ForwardAuth Middleware, where Traefik
removes client supplied values and copies the auth response values. The `,(0,n.jsx)(t.code,{children:`NetworkPolicy`}),`
below does not protect public `,(0,n.jsx)(t.code,{children:`Ingress`}),` paths; strip all of these headers from public
requests before forwarding them to the app. If you allow other pods to call the app
directly, ensure the app cannot accept forged identity headers from those pods.`]}),`
`,(0,n.jsxs)(t.li,{children:[(0,n.jsx)(t.code,{children:`addAuthCookiesToResponse`}),` sends the refreshed session cookie back to the browser.
`,(0,n.jsx)(t.strong,{children:`Don't remove it`}),`: without it, sessions break after about 4 minutes.`]}),`
`]}),`
`,(0,n.jsx)(r,{type:`note`,title:`One permission per Middleware`,children:(0,n.jsxs)(t.p,{children:[(0,n.jsx)(t.code,{children:`allowed_groups`}),` takes a comma-separated list, and `,(0,n.jsx)(t.strong,{children:`any one`}),` permission is enough
(`,(0,n.jsx)(t.code,{children:`?allowed_groups=a:access,b:access`}),`). For different rules on different paths, add one
Middleware per rule, with one `,(0,n.jsx)(t.code,{children:`Ingress`}),` each.`]})}),`
`,(0,n.jsxs)(t.p,{children:[`Add the file to `,(0,n.jsx)(t.code,{children:`apps/<k8s-namespace>/kustomization.yaml`}),`, and make the app's Flux
Kustomization in `,(0,n.jsx)(t.code,{children:`clusters/k3s/apps/<k8s-namespace>.yaml`}),` wait for the gateway:`]}),`
`,(0,n.jsx)(n.Fragment,{children:(0,n.jsx)(t.pre,{className:`shiki shiki-themes github-light github-dark has-diff`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`clusters/k3s/apps/<k8s-namespace>.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:(0,n.jsxs)(t.code,{children:[(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  dependsOn`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-secret-stores`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-storage`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-traefik`})]}),`
`,(0,n.jsxs)(t.span,{className:`line diff add`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-sso`})]})]})})}),`
`,(0,n.jsx)(t.h3,{id:`use-it-from-the-ingress`,children:`Use it from the Ingress`}),`
`,(0,n.jsxs)(t.p,{children:[`Reference the Middleware as `,(0,n.jsx)(t.code,{children:`<k8s-namespace>-<name>@kubernetescrd`}),`:`]}),`
`,(0,n.jsx)(n.Fragment,{children:(0,n.jsx)(t.pre,{className:`shiki shiki-themes github-light github-dark has-diff`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`apps/<k8s-namespace>/ingress.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:(0,n.jsxs)(t.code,{children:[(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  annotations`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    traefik.ingress.kubernetes.io/router.entrypoints`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`web`})]}),`
`,(0,n.jsxs)(t.span,{className:`line diff add`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    traefik.ingress.kubernetes.io/router.middlewares`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<k8s-namespace>-sso@kubernetescrd`})]})]})})}),`
`,(0,n.jsxs)(t.p,{children:[`The annotation applies to every host and path of that `,(0,n.jsx)(t.code,{children:`Ingress`}),`. Anything that must stay
public (a status page, a webhook, a health endpoint) goes in a `,(0,n.jsx)(t.strong,{children:`separate`}),` `,(0,n.jsx)(t.code,{children:`Ingress`}),`
without the SSO Middleware. List only the paths intended to be public—for example,
keeping an internal dashboard protected on one host while serving a public status page
on another.`]}),`
`,(0,n.jsx)(t.h3,{id:`admit-only-traefik`,children:`Admit only Traefik`}),`
`,(0,n.jsxs)(t.p,{children:[`The gateway protects the route, not the pod. Add a `,(0,n.jsx)(t.code,{children:`NetworkPolicy`}),` so nothing else in the
cluster can call the app's Service directly:`]}),`
`,(0,n.jsx)(n.Fragment,{children:(0,n.jsx)(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`apps/<k8s-namespace>/network-policy.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:(0,n.jsxs)(t.code,{children:[(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`networking.k8s.io/v1`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`NetworkPolicy`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`allow-traefik`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`spec`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  podSelector`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    matchLabels`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      app`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  policyTypes`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: [`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Ingress`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`]`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  ingress`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`from`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`        - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`namespaceSelector`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            matchLabels`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`              kubernetes.io/metadata.name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`kube-system`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          podSelector`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            matchLabels`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`              app.kubernetes.io/name`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`traefik`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      ports`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`        - `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`port`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<port>`})]}),`
`,(0,n.jsxs)(t.span,{className:`line`,children:[(0,n.jsx)(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          protocol`}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),(0,n.jsx)(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`TCP`})]})]})})}),`
`,(0,n.jsxs)(t.p,{children:[`If other pods legitimately call the app (e.g. Prometheus scraping it), add them as further
`,(0,n.jsx)(t.code,{children:`from`}),` entries.`]}),`
`,(0,n.jsxs)(r,{type:`warning`,title:`Disabling the app's own login`,children:[(0,n.jsx)(t.p,{children:`Turn off the app's built-in login only once all of the following hold. Otherwise anyone
who reaches the app is an admin.`}),(0,n.jsxs)(t.ul,{children:[`
`,(0,n.jsxs)(t.li,{children:[`The `,(0,n.jsx)(t.code,{children:`NetworkPolicy`}),` is applied.`]}),`
`,(0,n.jsxs)(t.li,{children:[`Every public `,(0,n.jsx)(t.code,{children:`Ingress`}),` lists only public paths.`]}),`
`,(0,n.jsx)(t.li,{children:`You have checked the gateway in a private window.`}),`
`]})]}),`
`,(0,n.jsx)(t.h3,{id:`check-it`,children:`Check it`}),`
`,(0,n.jsx)(t.p,{children:`In a private window:`}),`
`,(0,n.jsxs)(t.ol,{children:[`
`,(0,n.jsxs)(t.li,{children:[`Open the app. You should land on `,(0,n.jsx)(t.code,{children:`auth.polinetwork.org`}),`, and after signing in, back on
the page you opened.`]}),`
`,(0,n.jsxs)(t.li,{children:[`Sign in with an account `,(0,n.jsx)(t.strong,{children:`without`}),` the permission: you should get `,(0,n.jsx)(t.code,{children:`403 Forbidden`}),`.`]}),`
`,(0,n.jsx)(t.li,{children:`Stay on the app for more than 5 minutes and keep using it: you shouldn't be sent back
to Auth.`}),`
`]}),`
`,(0,n.jsx)(t.h2,{id:`troubleshooting`,children:`Troubleshooting`}),`
`,(0,n.jsxs)(t.table,{children:[(0,n.jsx)(t.thead,{children:(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.th,{children:`Symptom`}),(0,n.jsx)(t.th,{children:`Likely cause`})]})}),(0,n.jsxs)(t.tbody,{children:[(0,n.jsxs)(t.tr,{children:[(0,n.jsxs)(t.td,{children:[(0,n.jsx)(t.code,{children:`403`}),` for everyone`]}),(0,n.jsxs)(t.td,{children:[`The permission isn't granted to your role, or its name differs from `,(0,n.jsx)(t.code,{children:`allowed_groups`}),`. Check `,(0,n.jsx)(t.em,{children:`Access → Roles`}),` on Auth.`]})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsxs)(t.td,{children:[`Back to the app on `,(0,n.jsx)(t.code,{children:`http://`}),` after sign-in`]}),(0,n.jsxs)(t.td,{children:[(0,n.jsx)(t.code,{children:`trustForwardHeader: true`}),` is missing from the Middleware.`]})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsx)(t.td,{children:`Sent back to Auth every few minutes`}),(0,n.jsxs)(t.td,{children:[(0,n.jsx)(t.code,{children:`addAuthCookiesToResponse`}),` is missing or doesn't list `,(0,n.jsx)(t.code,{children:`__Secure-pn_sso`}),`.`]})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsxs)(t.td,{children:[(0,n.jsx)(t.code,{children:`404`}),` on the app`]}),(0,n.jsxs)(t.td,{children:[`The Middleware name or namespace in the annotation is wrong: Traefik drops the route. Check Traefik's logs in `,(0,n.jsx)(t.code,{children:`kube-system`}),`.`]})]}),(0,n.jsxs)(t.tr,{children:[(0,n.jsxs)(t.td,{children:[(0,n.jsx)(t.code,{children:`500`}),` on every protected app`]}),(0,n.jsxs)(t.td,{children:[`oauth2-proxy is down: check `,(0,n.jsx)(t.code,{children:`kubectl get pods -n sso`}),` and the `,(0,n.jsx)(t.code,{children:`infrastructure-sso`}),` Kustomization in the Flux Web UI.`]})]})]})]})]})}function c(e={}){let{wrapper:t}=e.components||{};return t?(0,n.jsx)(t,{...e,children:(0,n.jsx)(s,{...e})}):s(e)}function l(e,t){throw Error(`Expected `+(t?`component`:`object`)+" `"+e+"` to be defined: you likely forgot to import, pass, or provide it.")}export{i as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};