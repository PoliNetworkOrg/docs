import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`Setup`,description:`Set up Cloudflare WARP, SSH, and the Azure CLI to access PoliNetwork's infrastructure.`},e=`If it's your first time accessing the infrastructure, you'll need to set up the tools and configure them.

<Callout type="caution">

This tutorial assumes your account has the right permissions to access the infrastructure. If not, please contact the [IT team](/docs/intro#contacts).
SSH access to the node is restricted to the **IT Lead** group.

</Callout>

## How access works [#how-access-works]

The K3s node \`k3s01\` lives at the private address \`10.43.1.4\`, inside the Azure
VNet \`vnet-k3s\`. The Azure firewall (NSG) denies all inbound traffic except
WireGuard (\`UDP 48726\`); no HTTP or SSH traffic reaches the VM directly from the
Internet:

- websites reach the cluster through a **Cloudflare Tunnel** (an outbound connection
  opened by \`cloudflared\` pods running in the cluster);
- people reach the VM through **Cloudflare WARP**, which routes \`10.43.1.4\` through
  the same tunnel, and **Cloudflare Access for Infrastructure**, which signs a
  short-lived SSH certificate after you log in with your PoliNetwork account.

There is no kubeconfig to download: you SSH into the node and run \`kubectl\` there.

## Cloudflare WARP & SSH [#cloudflare-warp--ssh]

- Install the [Cloudflare WARP client](https://developers.cloudflare.com/cloudflare-one/connections/connect-devices/warp/download-warp/).

- Enroll it in PoliNetwork's Cloudflare Zero Trust organization
  (*Preferences → Account → Login to Cloudflare Zero Trust*) and log in with your
  PoliNetwork account. Ask the [IT team](/docs/intro#contacts) for the organization (team) name.

- With WARP connected, SSH into the node:

  \`\`\`sh
  ssh pnadmin@10.43.1.4
  \`\`\`

  The first time, your browser asks you to authenticate. You don't need an SSH key:
  Cloudflare issues a short-lived certificate for the \`pnadmin\` user, and the node
  only accepts keys and Cloudflare Access certificates (no passwords, no root login).

- To check if everything is working, run \`k3s kubectl get pods -n <namespace>\`. You should see a list of pods.

<Callout type="tip">

\`pnadmin\` is in the \`k3s-admin\` group, which can read the K3s kubeconfig, so
\`k3s kubectl\` works without \`sudo\`. Add an alias to save some typing:

\`\`\`sh
echo "alias kubectl='k3s kubectl'" >> ~/.bashrc
\`\`\`

The rest of the docs write \`kubectl\` and assume this alias.

</Callout>

<Callout type="info">

The possible values of \`<namespace>\` match the folders in
[\`apps/\`](https://github.com/polinetworkorg/polinetwork-cd/tree/main/apps) in the
polinetwork-cd repository (e.g. \`web\`, \`backend\`, \`postgres\`). Run
\`kubectl get namespaces\` to see them all.

</Callout>

<Callout type="danger" title="Break-glass access">

If Cloudflare is down or the tunnel is broken, you can still reach the VM through
**Azure Run Command** or the **Serial Console** in the Azure portal (VM \`k3s01\`,
resource group \`rg-polinetwork\`). Use them only for emergencies.
If you don't have Azure portal access or need help during an outage, contact the [IT team](/docs/intro#contacts)
(and the [Direttivo](/docs/intro#contacts) for urgent incidents).

</Callout>

## Azure CLI [#azure-cli]

You still need the Azure CLI to manage secrets in Key Vault and to inspect Azure
resources.

- Download and install the [Azure CLI](https://docs.microsoft.com/en-us/cli/azure/install-azure-cli?view=azure-cli-latest).

- Run \`az login\` to log in.

You don't need \`az aks get-credentials\` or \`kubelogin\` anymore: those were only
needed for the old AKS cluster.

## Web dashboards [#web-dashboards]

| URL | What | Who can log in |
|-----|------|----------------|
| [flux.polinetwork.org](https://flux.polinetwork.org) | Flux Web UI: sync status of every app, reconcile/suspend/resume | Users with \`flux:access\`, via auth.polinetwork.org (ask the [IT team](/docs/intro#contacts)) |
| [monitoring.polinetwork.org](https://monitoring.polinetwork.org) | Grafana dashboards (Prometheus metrics) | PoliNetwork Auth (ask the [IT team](/docs/intro#contacts) for access) |
| [uptime.polinetwork.org](https://uptime.polinetwork.org) | Gatus internal uptime dashboard | \`it-member\` role, via auth.polinetwork.org (ask the [IT team](/docs/intro#contacts)) |
| [status.polinetwork.org](https://status.polinetwork.org) | Gatus public status page | Public |

## Port Forwarding [#port-forwarding]

To access services running on the cluster (such as the PostgreSQL database), you
need two hops: \`kubectl port-forward\` on the node, and an SSH tunnel from your
machine to the node. You can do both with one command:

\`\`\`sh
ssh -L <local-port>:localhost:<remote-port> pnadmin@10.43.1.4 \\
  k3s kubectl port-forward -n <namespace> svc/<service-name> <remote-port>:<service-port>
\`\`\`

For example, to reach PostgreSQL on \`localhost:5432\`:

\`\`\`sh
ssh -L 5432:localhost:5432 pnadmin@10.43.1.4 \\
  k3s kubectl port-forward -n postgres svc/postgres-service 5432:5432
\`\`\`

Keep the command running while you use the connection, and stop it with \`Ctrl+C\`.

<Callout type="tip">

Run \`kubectl get svc -n <namespace>\` on the node to find service names and ports.
You can use the same template to connect to other services.

</Callout>
`,a={contents:[{heading:void 0,content:`If it's your first time accessing the infrastructure, you'll need to set up the tools and configure them.`},{heading:void 0,content:`This tutorial assumes your account has the right permissions to access the infrastructure. If not, please contact the IT team.
SSH access to the node is restricted to the **IT Lead** group.`},{heading:`how-access-works`,content:"The K3s node `k3s01` lives at the private address `10.43.1.4`, inside the Azure\nVNet `vnet-k3s`. The Azure firewall (NSG) denies all inbound traffic except\nWireGuard (`UDP 48726`); no HTTP or SSH traffic reaches the VM directly from the\nInternet:"},{heading:`how-access-works`,content:"websites reach the cluster through a **Cloudflare Tunnel** (an outbound connection\nopened by `cloudflared` pods running in the cluster);"},{heading:`how-access-works`,content:`people reach the VM through **Cloudflare WARP**, which routes \`10.43.1.4\` through
the same tunnel, and **Cloudflare Access for Infrastructure**, which signs a
short-lived SSH certificate after you log in with your PoliNetwork account.`},{heading:`how-access-works`,content:"There is no kubeconfig to download: you SSH into the node and run `kubectl` there."},{heading:`cloudflare-warp--ssh`,content:`Install the Cloudflare WARP client.`},{heading:`cloudflare-warp--ssh`,content:`Enroll it in PoliNetwork's Cloudflare Zero Trust organization
(*Preferences → Account → Login to Cloudflare Zero Trust*) and log in with your
PoliNetwork account. Ask the IT team for the organization (team) name.`},{heading:`cloudflare-warp--ssh`,content:`With WARP connected, SSH into the node:`},{heading:`cloudflare-warp--ssh`,content:`The first time, your browser asks you to authenticate. You don't need an SSH key:
Cloudflare issues a short-lived certificate for the \`pnadmin\` user, and the node
only accepts keys and Cloudflare Access certificates (no passwords, no root login).`},{heading:`cloudflare-warp--ssh`,content:"To check if everything is working, run `k3s kubectl get pods -n <namespace>`. You should see a list of pods."},{heading:`cloudflare-warp--ssh`,content:"`pnadmin` is in the `k3s-admin` group, which can read the K3s kubeconfig, so\n`k3s kubectl` works without `sudo`. Add an alias to save some typing:"},{heading:`cloudflare-warp--ssh`,content:"The rest of the docs write `kubectl` and assume this alias."},{heading:`cloudflare-warp--ssh`,content:"The possible values of `<namespace>` match the folders in\n`apps/` in the\npolinetwork-cd repository (e.g. `web`, `backend`, `postgres`). Run\n`kubectl get namespaces` to see them all."},{heading:`cloudflare-warp--ssh`,content:`If Cloudflare is down or the tunnel is broken, you can still reach the VM through
**Azure Run Command** or the **Serial Console** in the Azure portal (VM \`k3s01\`,
resource group \`rg-polinetwork\`). Use them only for emergencies.
If you don't have Azure portal access or need help during an outage, contact the IT team
(and the Direttivo for urgent incidents).`},{heading:`azure-cli`,content:`You still need the Azure CLI to manage secrets in Key Vault and to inspect Azure
resources.`},{heading:`azure-cli`,content:`Download and install the Azure CLI.`},{heading:`azure-cli`,content:"Run `az login` to log in."},{heading:`azure-cli`,content:"You don't need `az aks get-credentials` or `kubelogin` anymore: those were only\nneeded for the old AKS cluster."},{heading:`web-dashboards`,content:`| URL                  | What                                                            | Who can log in                                                       |
| -------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------- |
| flux.polinetwork.org | Flux Web UI: sync status of every app, reconcile/suspend/resume | Users with \`flux:access\`, via auth.polinetwork.org (ask the IT team) |`,table:`table-0`},{heading:`web-dashboards`,content:`| URL                        | What                                    | Who can log in                                |
| -------------------------- | --------------------------------------- | --------------------------------------------- |
| monitoring.polinetwork.org | Grafana dashboards (Prometheus metrics) | PoliNetwork Auth (ask the IT team for access) |`,table:`table-0`},{heading:`web-dashboards`,content:`| URL                    | What                            | Who can log in                                               |
| ---------------------- | ------------------------------- | ------------------------------------------------------------ |
| uptime.polinetwork.org | Gatus internal uptime dashboard | \`it-member\` role, via auth.polinetwork.org (ask the IT team) |`,table:`table-0`},{heading:`web-dashboards`,content:`| URL                    | What                     | Who can log in |
| ---------------------- | ------------------------ | -------------- |
| status.polinetwork.org | Gatus public status page | Public         |`,table:`table-0`},{heading:`port-forwarding`,content:`To access services running on the cluster (such as the PostgreSQL database), you
need two hops: \`kubectl port-forward\` on the node, and an SSH tunnel from your
machine to the node. You can do both with one command:`},{heading:`port-forwarding`,content:"For example, to reach PostgreSQL on `localhost:5432`:"},{heading:`port-forwarding`,content:"Keep the command running while you use the connection, and stop it with `Ctrl+C`."},{heading:`port-forwarding`,content:"Run `kubectl get svc -n <namespace>` on the node to find service names and ports.\nYou can use the same template to connect to other services."}],headings:[{id:`how-access-works`,content:`How access works`},{id:`cloudflare-warp--ssh`,content:`Cloudflare WARP & SSH`},{id:`azure-cli`,content:`Azure CLI`},{id:`web-dashboards`,content:`Web dashboards`},{id:`port-forwarding`,content:`Port Forwarding`}]},o=[{depth:2,url:`#how-access-works`,title:n.jsx(n.Fragment,{children:`How access works`})},{depth:2,url:`#cloudflare-warp--ssh`,title:n.jsx(n.Fragment,{children:`Cloudflare WARP & SSH`})},{depth:2,url:`#azure-cli`,title:n.jsx(n.Fragment,{children:`Azure CLI`})},{depth:2,url:`#web-dashboards`,title:n.jsx(n.Fragment,{children:`Web dashboards`})},{depth:2,url:`#port-forwarding`,title:n.jsx(n.Fragment,{children:`Port Forwarding`})}];function s(i){let t={a:`a`,code:`code`,em:`em`,h2:`h2`,li:`li`,p:`p`,pre:`pre`,span:`span`,strong:`strong`,table:`table`,tbody:`tbody`,td:`td`,th:`th`,thead:`thead`,tr:`tr`,ul:`ul`,...i.components},{Callout:r}=t;return r||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Callout`,!0),n.jsxs(n.Fragment,{children:[n.jsx(t.p,{children:`If it's your first time accessing the infrastructure, you'll need to set up the tools and configure them.`}),`
`,n.jsx(r,{type:`caution`,children:n.jsxs(t.p,{children:[`This tutorial assumes your account has the right permissions to access the infrastructure. If not, please contact the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),`.
SSH access to the node is restricted to the `,n.jsx(t.strong,{children:`IT Lead`}),` group.`]})}),`
`,n.jsx(t.h2,{id:`how-access-works`,children:`How access works`}),`
`,n.jsxs(t.p,{children:[`The K3s node `,n.jsx(t.code,{children:`k3s01`}),` lives at the private address `,n.jsx(t.code,{children:`10.43.1.4`}),`, inside the Azure
VNet `,n.jsx(t.code,{children:`vnet-k3s`}),`. The Azure firewall (NSG) denies all inbound traffic except
WireGuard (`,n.jsx(t.code,{children:`UDP 48726`}),`); no HTTP or SSH traffic reaches the VM directly from the
Internet:`]}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsxs(t.li,{children:[`websites reach the cluster through a `,n.jsx(t.strong,{children:`Cloudflare Tunnel`}),` (an outbound connection
opened by `,n.jsx(t.code,{children:`cloudflared`}),` pods running in the cluster);`]}),`
`,n.jsxs(t.li,{children:[`people reach the VM through `,n.jsx(t.strong,{children:`Cloudflare WARP`}),`, which routes `,n.jsx(t.code,{children:`10.43.1.4`}),` through
the same tunnel, and `,n.jsx(t.strong,{children:`Cloudflare Access for Infrastructure`}),`, which signs a
short-lived SSH certificate after you log in with your PoliNetwork account.`]}),`
`]}),`
`,n.jsxs(t.p,{children:[`There is no kubeconfig to download: you SSH into the node and run `,n.jsx(t.code,{children:`kubectl`}),` there.`]}),`
`,n.jsx(t.h2,{id:`cloudflare-warp--ssh`,children:`Cloudflare WARP & SSH`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsxs(t.li,{children:[`
`,n.jsxs(t.p,{children:[`Install the `,n.jsx(t.a,{href:`https://developers.cloudflare.com/cloudflare-one/connections/connect-devices/warp/download-warp/`,children:`Cloudflare WARP client`}),`.`]}),`
`]}),`
`,n.jsxs(t.li,{children:[`
`,n.jsxs(t.p,{children:[`Enroll it in PoliNetwork's Cloudflare Zero Trust organization
(`,n.jsx(t.em,{children:`Preferences → Account → Login to Cloudflare Zero Trust`}),`) and log in with your
PoliNetwork account. Ask the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),` for the organization (team) name.`]}),`
`]}),`
`,n.jsxs(t.li,{children:[`
`,n.jsx(t.p,{children:`With WARP connected, SSH into the node:`}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsx(t.code,{children:n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`ssh`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pnadmin@10.43.1.4`})]})})})}),`
`,n.jsxs(t.p,{children:[`The first time, your browser asks you to authenticate. You don't need an SSH key:
Cloudflare issues a short-lived certificate for the `,n.jsx(t.code,{children:`pnadmin`}),` user, and the node
only accepts keys and Cloudflare Access certificates (no passwords, no root login).`]}),`
`]}),`
`,n.jsxs(t.li,{children:[`
`,n.jsxs(t.p,{children:[`To check if everything is working, run `,n.jsx(t.code,{children:`k3s kubectl get pods -n <namespace>`}),`. You should see a list of pods.`]}),`
`]}),`
`]}),`
`,n.jsxs(r,{type:`tip`,children:[n.jsxs(t.p,{children:[n.jsx(t.code,{children:`pnadmin`}),` is in the `,n.jsx(t.code,{children:`k3s-admin`}),` group, which can read the K3s kubeconfig, so
`,n.jsx(t.code,{children:`k3s kubectl`}),` works without `,n.jsx(t.code,{children:`sudo`}),`. Add an alias to save some typing:`]}),n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsx(t.code,{children:n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`echo`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "alias kubectl='k3s kubectl'"`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` >>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` ~/.bashrc`})]})})})}),n.jsxs(t.p,{children:[`The rest of the docs write `,n.jsx(t.code,{children:`kubectl`}),` and assume this alias.`]})]}),`
`,n.jsx(r,{type:`info`,children:n.jsxs(t.p,{children:[`The possible values of `,n.jsx(t.code,{children:`<namespace>`}),` match the folders in
`,n.jsx(t.a,{href:`https://github.com/polinetworkorg/polinetwork-cd/tree/main/apps`,children:n.jsx(t.code,{children:`apps/`})}),` in the
polinetwork-cd repository (e.g. `,n.jsx(t.code,{children:`web`}),`, `,n.jsx(t.code,{children:`backend`}),`, `,n.jsx(t.code,{children:`postgres`}),`). Run
`,n.jsx(t.code,{children:`kubectl get namespaces`}),` to see them all.`]})}),`
`,n.jsx(r,{type:`danger`,title:`Break-glass access`,children:n.jsxs(t.p,{children:[`If Cloudflare is down or the tunnel is broken, you can still reach the VM through
`,n.jsx(t.strong,{children:`Azure Run Command`}),` or the `,n.jsx(t.strong,{children:`Serial Console`}),` in the Azure portal (VM `,n.jsx(t.code,{children:`k3s01`}),`,
resource group `,n.jsx(t.code,{children:`rg-polinetwork`}),`). Use them only for emergencies.
If you don't have Azure portal access or need help during an outage, contact the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),`
(and the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`Direttivo`}),` for urgent incidents).`]})}),`
`,n.jsx(t.h2,{id:`azure-cli`,children:`Azure CLI`}),`
`,n.jsx(t.p,{children:`You still need the Azure CLI to manage secrets in Key Vault and to inspect Azure
resources.`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsxs(t.li,{children:[`
`,n.jsxs(t.p,{children:[`Download and install the `,n.jsx(t.a,{href:`https://docs.microsoft.com/en-us/cli/azure/install-azure-cli?view=azure-cli-latest`,children:`Azure CLI`}),`.`]}),`
`]}),`
`,n.jsxs(t.li,{children:[`
`,n.jsxs(t.p,{children:[`Run `,n.jsx(t.code,{children:`az login`}),` to log in.`]}),`
`]}),`
`]}),`
`,n.jsxs(t.p,{children:[`You don't need `,n.jsx(t.code,{children:`az aks get-credentials`}),` or `,n.jsx(t.code,{children:`kubelogin`}),` anymore: those were only
needed for the old AKS cluster.`]}),`
`,n.jsx(t.h2,{id:`web-dashboards`,children:`Web dashboards`}),`
`,n.jsxs(t.table,{children:[n.jsx(t.thead,{children:n.jsxs(t.tr,{children:[n.jsx(t.th,{children:`URL`}),n.jsx(t.th,{children:`What`}),n.jsx(t.th,{children:`Who can log in`})]})}),n.jsxs(t.tbody,{children:[n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.a,{href:`https://flux.polinetwork.org`,children:`flux.polinetwork.org`})}),n.jsx(t.td,{children:`Flux Web UI: sync status of every app, reconcile/suspend/resume`}),n.jsxs(t.td,{children:[`Users with `,n.jsx(t.code,{children:`flux:access`}),`, via auth.polinetwork.org (ask the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),`)`]})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.a,{href:`https://monitoring.polinetwork.org`,children:`monitoring.polinetwork.org`})}),n.jsx(t.td,{children:`Grafana dashboards (Prometheus metrics)`}),n.jsxs(t.td,{children:[`PoliNetwork Auth (ask the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),` for access)`]})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.a,{href:`https://uptime.polinetwork.org`,children:`uptime.polinetwork.org`})}),n.jsx(t.td,{children:`Gatus internal uptime dashboard`}),n.jsxs(t.td,{children:[n.jsx(t.code,{children:`it-member`}),` role, via auth.polinetwork.org (ask the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),`)`]})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.a,{href:`https://status.polinetwork.org`,children:`status.polinetwork.org`})}),n.jsx(t.td,{children:`Gatus public status page`}),n.jsx(t.td,{children:`Public`})]})]})]}),`
`,n.jsx(t.h2,{id:`port-forwarding`,children:`Port Forwarding`}),`
`,n.jsxs(t.p,{children:[`To access services running on the cluster (such as the PostgreSQL database), you
need two hops: `,n.jsx(t.code,{children:`kubectl port-forward`}),` on the node, and an SSH tunnel from your
machine to the node. You can do both with one command:`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`ssh`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -L`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`local-por`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`t`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`:localhost:`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`remote-por`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`t`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pnadmin@10.43.1.4`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`  k3s`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` port-forward`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`namespac`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` svc/`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`service-nam`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`remote-por`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`t`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`:`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`service-por`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`t`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`})]})]})})}),`
`,n.jsxs(t.p,{children:[`For example, to reach PostgreSQL on `,n.jsx(t.code,{children:`localhost:5432`}),`:`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`ssh`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -L`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` 5432:localhost:5432`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pnadmin@10.43.1.4`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`  k3s`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` port-forward`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` postgres`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` svc/postgres-service`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` 5432:5432`})]})]})})}),`
`,n.jsxs(t.p,{children:[`Keep the command running while you use the connection, and stop it with `,n.jsx(t.code,{children:`Ctrl+C`}),`.`]}),`
`,n.jsx(r,{type:`tip`,children:n.jsxs(t.p,{children:[`Run `,n.jsx(t.code,{children:`kubectl get svc -n <namespace>`}),` on the node to find service names and ports.
You can use the same template to connect to other services.`]})})]})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};