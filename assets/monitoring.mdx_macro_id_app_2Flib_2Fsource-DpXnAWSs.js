import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`Monitoring`,description:`Alerts, dashboards, and kubectl commands for monitoring pods, Flux, and node health.`},e=`## Alerts [#alerts]

You usually don't have to go looking for problems: Prometheus evaluates alert
rules and Alertmanager sends them to our **Telegram** alert chat (ask
the [IT team](/docs/intro#contacts) to be added). Critical alerts
repeat every hour, warnings every 12 hours. Among others, you get alerted when:

- the node is short on CPU, memory, disk space or inodes;
- a pod is crash-looping, OOM-killed or not running, or a deployment is missing replicas;
- a Flux resource, an \`ExternalSecret\` or a secret store is not ready;
- the Cloudflare tunnel has no connections (all public websites are down);
- a backup hasn't succeeded on schedule.

The rules live in \`apps/monitoring/prometheus/alert-rules.yml\` in polinetwork-cd.

## Dashboards [#dashboards]

- [Flux Web UI](https://flux.polinetwork.org): is every app in sync with Git? Why not?
- [Grafana](https://monitoring.polinetwork.org): node and container metrics from Prometheus.
- [Gatus (public)](https://status.polinetwork.org): public status page.
- [Gatus (internal)](https://uptime.polinetwork.org): internal uptime checks (requires the \`it-member\` role).

## From the command line [#from-the-command-line]

[SSH into the node](/docs/infrastructure/getting-started/setup#cloudflare-warp--ssh), then run

\`\`\`sh
kubectl get pods -A
\`\`\`

This will give you a breakdown of all the pods running in the infrastructure.
Besides one namespace per app (\`web\`, \`backend\`, \`postgres\`, ...), you'll see:

| Namespace | What runs there |
|-----------|-----------------|
| \`flux-system\` | Flux controllers, the Flux Web UI |
| \`external-secrets\` | External Secrets Operator |
| \`cloudflared\` | The two Cloudflare Tunnel connectors |
| \`local-path-storage\` | The volume provisioner |
| \`kube-system\` | K3s components: CoreDNS, Traefik, metrics-server, node-exporter |

Look at the \`READY\`, \`STATUS\` and \`RESTARTS\` columns: a pod that is not \`Running\`,
or whose restart count keeps growing, needs a look. Some useful follow-ups:

\`\`\`sh
# Events and the reason of the last restart
kubectl describe pod -n <namespace> <pod-name>

# Logs (add --previous to see the logs of the crashed container)
kubectl logs -n <namespace> deploy/<deployment-name>

# CPU and memory usage per pod
kubectl top pods -A

# Apps that Flux couldn't apply
kubectl get kustomizations -n flux-system
\`\`\`

Find an overview of Flux in [Flux](/docs/infrastructure/getting-started/cloud-infrastructure/flux).
`,a={contents:[{heading:`alerts`,content:`You usually don't have to go looking for problems: Prometheus evaluates alert
rules and Alertmanager sends them to our **Telegram** alert chat (ask
the IT team to be added). Critical alerts
repeat every hour, warnings every 12 hours. Among others, you get alerted when:`},{heading:`alerts`,content:`the node is short on CPU, memory, disk space or inodes;`},{heading:`alerts`,content:`a pod is crash-looping, OOM-killed or not running, or a deployment is missing replicas;`},{heading:`alerts`,content:"a Flux resource, an `ExternalSecret` or a secret store is not ready;"},{heading:`alerts`,content:`the Cloudflare tunnel has no connections (all public websites are down);`},{heading:`alerts`,content:`a backup hasn't succeeded on schedule.`},{heading:`alerts`,content:"The rules live in `apps/monitoring/prometheus/alert-rules.yml` in polinetwork-cd."},{heading:`dashboards`,content:`Flux Web UI: is every app in sync with Git? Why not?`},{heading:`dashboards`,content:`Grafana: node and container metrics from Prometheus.`},{heading:`dashboards`,content:`Gatus (public): public status page.`},{heading:`dashboards`,content:"Gatus (internal): internal uptime checks (requires the `it-member` role)."},{heading:`from-the-command-line`,content:`SSH into the node, then run`},{heading:`from-the-command-line`,content:"This will give you a breakdown of all the pods running in the infrastructure.\nBesides one namespace per app (`web`, `backend`, `postgres`, ...), you'll see:"},{heading:`from-the-command-line`,content:`| Namespace     | What runs there                   |
| ------------- | --------------------------------- |
| \`flux-system\` | Flux controllers, the Flux Web UI |`,table:`table-0`},{heading:`from-the-command-line`,content:`| Namespace          | What runs there           |
| ------------------ | ------------------------- |
| \`external-secrets\` | External Secrets Operator |`,table:`table-0`},{heading:`from-the-command-line`,content:`| Namespace     | What runs there                      |
| ------------- | ------------------------------------ |
| \`cloudflared\` | The two Cloudflare Tunnel connectors |`,table:`table-0`},{heading:`from-the-command-line`,content:`| Namespace            | What runs there        |
| -------------------- | ---------------------- |
| \`local-path-storage\` | The volume provisioner |`,table:`table-0`},{heading:`from-the-command-line`,content:`| Namespace     | What runs there                                                 |
| ------------- | --------------------------------------------------------------- |
| \`kube-system\` | K3s components: CoreDNS, Traefik, metrics-server, node-exporter |`,table:`table-0`},{heading:`from-the-command-line`,content:"Look at the `READY`, `STATUS` and `RESTARTS` columns: a pod that is not `Running`,\nor whose restart count keeps growing, needs a look. Some useful follow-ups:"},{heading:`from-the-command-line`,content:`Find an overview of Flux in Flux.`}],headings:[{id:`alerts`,content:`Alerts`},{id:`dashboards`,content:`Dashboards`},{id:`from-the-command-line`,content:`From the command line`}]},o=[{depth:2,url:`#alerts`,title:n.jsx(n.Fragment,{children:`Alerts`})},{depth:2,url:`#dashboards`,title:n.jsx(n.Fragment,{children:`Dashboards`})},{depth:2,url:`#from-the-command-line`,title:n.jsx(n.Fragment,{children:`From the command line`})}];function s(i){let t={a:`a`,code:`code`,h2:`h2`,li:`li`,p:`p`,pre:`pre`,span:`span`,strong:`strong`,table:`table`,tbody:`tbody`,td:`td`,th:`th`,thead:`thead`,tr:`tr`,ul:`ul`,...i.components};return n.jsxs(n.Fragment,{children:[n.jsx(t.h2,{id:`alerts`,children:`Alerts`}),`
`,n.jsxs(t.p,{children:[`You usually don't have to go looking for problems: Prometheus evaluates alert
rules and Alertmanager sends them to our `,n.jsx(t.strong,{children:`Telegram`}),` alert chat (ask
the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),` to be added). Critical alerts
repeat every hour, warnings every 12 hours. Among others, you get alerted when:`]}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsx(t.li,{children:`the node is short on CPU, memory, disk space or inodes;`}),`
`,n.jsx(t.li,{children:`a pod is crash-looping, OOM-killed or not running, or a deployment is missing replicas;`}),`
`,n.jsxs(t.li,{children:[`a Flux resource, an `,n.jsx(t.code,{children:`ExternalSecret`}),` or a secret store is not ready;`]}),`
`,n.jsx(t.li,{children:`the Cloudflare tunnel has no connections (all public websites are down);`}),`
`,n.jsx(t.li,{children:`a backup hasn't succeeded on schedule.`}),`
`]}),`
`,n.jsxs(t.p,{children:[`The rules live in `,n.jsx(t.code,{children:`apps/monitoring/prometheus/alert-rules.yml`}),` in polinetwork-cd.`]}),`
`,n.jsx(t.h2,{id:`dashboards`,children:`Dashboards`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsxs(t.li,{children:[n.jsx(t.a,{href:`https://flux.polinetwork.org`,children:`Flux Web UI`}),`: is every app in sync with Git? Why not?`]}),`
`,n.jsxs(t.li,{children:[n.jsx(t.a,{href:`https://monitoring.polinetwork.org`,children:`Grafana`}),`: node and container metrics from Prometheus.`]}),`
`,n.jsxs(t.li,{children:[n.jsx(t.a,{href:`https://status.polinetwork.org`,children:`Gatus (public)`}),`: public status page.`]}),`
`,n.jsxs(t.li,{children:[n.jsx(t.a,{href:`https://uptime.polinetwork.org`,children:`Gatus (internal)`}),`: internal uptime checks (requires the `,n.jsx(t.code,{children:`it-member`}),` role).`]}),`
`]}),`
`,n.jsx(t.h2,{id:`from-the-command-line`,children:`From the command line`}),`
`,n.jsxs(t.p,{children:[n.jsx(t.a,{href:`/docs/infrastructure/getting-started/setup#cloudflare-warp--ssh`,children:`SSH into the node`}),`, then run`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsx(t.code,{children:n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` get`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pods`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -A`})]})})})}),`
`,n.jsxs(t.p,{children:[`This will give you a breakdown of all the pods running in the infrastructure.
Besides one namespace per app (`,n.jsx(t.code,{children:`web`}),`, `,n.jsx(t.code,{children:`backend`}),`, `,n.jsx(t.code,{children:`postgres`}),`, ...), you'll see:`]}),`
`,n.jsxs(t.table,{children:[n.jsx(t.thead,{children:n.jsxs(t.tr,{children:[n.jsx(t.th,{children:`Namespace`}),n.jsx(t.th,{children:`What runs there`})]})}),n.jsxs(t.tbody,{children:[n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.code,{children:`flux-system`})}),n.jsx(t.td,{children:`Flux controllers, the Flux Web UI`})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.code,{children:`external-secrets`})}),n.jsx(t.td,{children:`External Secrets Operator`})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.code,{children:`cloudflared`})}),n.jsx(t.td,{children:`The two Cloudflare Tunnel connectors`})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.code,{children:`local-path-storage`})}),n.jsx(t.td,{children:`The volume provisioner`})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:n.jsx(t.code,{children:`kube-system`})}),n.jsx(t.td,{children:`K3s components: CoreDNS, Traefik, metrics-server, node-exporter`})]})]})]}),`
`,n.jsxs(t.p,{children:[`Look at the `,n.jsx(t.code,{children:`READY`}),`, `,n.jsx(t.code,{children:`STATUS`}),` and `,n.jsx(t.code,{children:`RESTARTS`}),` columns: a pod that is not `,n.jsx(t.code,{children:`Running`}),`,
or whose restart count keeps growing, needs a look. Some useful follow-ups:`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# Events and the reason of the last restart`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` describe`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pod`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`namespac`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`pod-nam`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# Logs (add --previous to see the logs of the crashed container)`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` logs`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`namespac`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` deploy/`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`deployment-nam`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# CPU and memory usage per pod`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` top`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pods`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -A`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# Apps that Flux couldn't apply`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` get`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` kustomizations`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` flux-system`})]})]})})}),`
`,n.jsxs(t.p,{children:[`Find an overview of Flux in `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/cloud-infrastructure/flux`,children:`Flux`}),`.`]})]})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};