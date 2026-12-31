import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`Deploy a New App`,description:`Step-by-step guide to deploying a new application to the K3s cluster with Flux.`},e=`## Introduction [#introduction]

We use k8s to deploy our applications, on our [K3s node](/docs/infrastructure/getting-started/cloud-infrastructure/k3s-node).  
Each app is a folder of plain k8s manifests in the
[polinetwork-cd](https://github.com/PoliNetworkOrg/polinetwork-cd/) repository, tied
together with [Kustomize](https://kustomize.io/). [Helm Charts](https://helm.sh/docs/topics/charts/)
are possible too, through a Flux \`HelmRelease\` (see \`infrastructure/external-secrets\` for an example).

You don't deploy from your machine: you open a PR, and once it's merged into \`main\`,
Flux applies it.  
Check [minikube](https://minikube.sigs.k8s.io/docs/start/?arch=%2Flinux%2Fx86-64%2Fstable%2Fbinary+download) or [K3s](https://docs.k3s.io/quick-start) to run a k8s cluster on your machine for testing purposes.

<Callout type="note" title="CD">

To deploy our applications, we use [Flux](https://fluxcd.io/flux/) syncing the
\`clusters/k3s\` folder of the \`main\` branch of
[polinetwork-cd](https://github.com/PoliNetworkOrg/polinetwork-cd/).

For more info, check out [Flux](/docs/infrastructure/getting-started/cloud-infrastructure/flux).

</Callout>

## Procedure [#procedure]

1. Publish a [Docker image](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-an-image/) with an **\`arm64\`** variant
2. [Create the app folder](#create-the-app-folder)
3. [Register the app with Flux](#register-the-app-with-flux)
4. Optionally, [publish it on a domain](#publish-it-on-a-domain), [add secrets](/docs/infrastructure/Guides/add-a-new-secret), [add storage](/docs/infrastructure/Guides/add-storage) and [enable automatic image updates](#automatic-image-updates)
5. Open a PR into polinetwork-cd, wait for CI, merge (contact the [IT team](/docs/intro#contacts) if you need access or a review)
6. Monitor the deploy on the [Flux Web UI](https://flux.polinetwork.org)

<Callout type="important" title="ARM64 images">

The node is ARM64. An image built only for \`amd64\` can't run there, and the pod fails
with \`exec format error\`. Build a multi-arch image (see the
[web workflow](https://github.com/PoliNetworkOrg/web/blob/main/.github/workflows/docker.yml)
for an example), or check that the third-party image you use publishes \`linux/arm64\`.

</Callout>

### Create the app folder [#create-the-app-folder]
This is the crucial part, so make sure to follow it step-by-step.
1. Clone [polinetwork-cd](https://github.com/PoliNetworkOrg/polinetwork-cd) repo
2. Create a new branch (named as you like, e.g. \`mc-server-deploy\`)
3. Create this minimal file structure:
\`\`\`
🗀 apps
└─ 🗀 <k8s-namespace>
   ├── kustomization.yaml
   ├── namespace.yaml
   └── deployment.yaml
\`\`\`

<Callout type="info">

The \`<k8s-namespace>\` should be a slug (lowercase words separated by hyphens) identifier of the application/service you want to deploy.  

Use the same \`<k8s-namespace>\` value for the folder name, the \`Namespace\` resource and
the \`namespace\` field of \`kustomization.yaml\`. You don't need to write the namespace in
the other manifests: Kustomize adds it.

</Callout>

\`\`\`yaml title="apps/<k8s-namespace>/kustomization.yaml"
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

namespace: <k8s-namespace>

resources:
  - namespace.yaml
  - deployment.yaml
\`\`\`

\`\`\`yaml title="apps/<k8s-namespace>/namespace.yaml"
apiVersion: v1
kind: Namespace
metadata:
  name: <k8s-namespace>
  annotations:
    kustomize.toolkit.fluxcd.io/prune: disabled
\`\`\`

The \`prune: disabled\` annotation keeps Flux from deleting the namespace, and with it
everything inside, if the app is removed from Git by mistake.

\`\`\`yaml title="apps/<k8s-namespace>/deployment.yaml"
apiVersion: v1
kind: Service
metadata:
  name: <app>-service
spec:
  selector:
    app: <app>
  ports:
    - name: http
      port: <port>
      targetPort: <port>
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: <app>
spec:
  replicas: 1
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 0   # keep the old pod until the new one is ready
      maxSurge: 1
  selector:
    matchLabels:
      app: <app>
  template:
    metadata:
      labels:
        app: <app>
    spec:
      containers:
        - name: <app>
          image: ghcr.io/polinetworkorg/<image>:latest
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: <port>
          readinessProbe:
            tcpSocket:
              port: <port>
            periodSeconds: 5
          livenessProbe:
            tcpSocket:
              port: <port>
            periodSeconds: 10
          resources:
            requests:
              cpu: 10m
              memory: 128Mi
            limits:
              memory: 256Mi
\`\`\`

A few rules we follow for every app:

- **Requests and limits.** Everything shares one node, so every container declares
  its memory request and limit. Base the numbers on what the app actually uses
  (\`kubectl top pods\`).
- **Probes.** The readiness probe is what makes rolling updates safe: without it,
  Kubernetes kills the old pod before the new one is serving.
- **Apps with a volume** use \`strategy: Recreate\` instead (see [Add Storage](/docs/infrastructure/Guides/add-storage)).
- Apps talk to each other through their Service:
  \`http://<service>.<namespace>.svc.cluster.local:<port>\`.

### Register the app with Flux [#register-the-app-with-flux]

Flux only deploys the apps listed in \`clusters/k3s/apps/\`. Create a Flux
\`Kustomization\` for the app:

\`\`\`yaml title="clusters/k3s/apps/<k8s-namespace>.yaml"
apiVersion: kustomize.toolkit.fluxcd.io/v1
kind: Kustomization
metadata:
  name: <k8s-namespace>
  namespace: flux-system
spec:
  dependsOn:
    - name: infrastructure-secret-stores
    - name: infrastructure-storage
    - name: infrastructure-traefik
  interval: 30m
  retryInterval: 1m
  timeout: 5m
  prune: true
  wait: true
  sourceRef:
    kind: GitRepository
    name: flux-system
  path: ./apps/<k8s-namespace>
\`\`\`

If the app needs another app to be up first (e.g. a database), add it to
\`dependsOn\` (e.g. \`- name: postgres\`).

Then add it to the list:

\`\`\`yaml title="clusters/k3s/apps/kustomization.yaml"
resources:
  - admin.yaml
  ...
  # [!code ++]
  - <k8s-namespace>.yaml
\`\`\`

If you want automatic image updates, write a \`ResourceSet\` instead of this
\`Kustomization\`: see [below](#automatic-image-updates).

### Publish it on a domain [#publish-it-on-a-domain]

Public traffic arrives through the Cloudflare Tunnel to Traefik, which routes it by
hostname. Two things are needed.

1. An \`Ingress\` in the app folder (and in \`kustomization.yaml\`):

\`\`\`yaml title="apps/<k8s-namespace>/ingress.yaml"
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: <app>
  annotations:
    traefik.ingress.kubernetes.io/router.entrypoints: web
spec:
  ingressClassName: traefik
  rules:
    - host: <hostname>.polinetwork.org
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: <app>-service
                port:
                  number: <port>
\`\`\`

2. A public hostname on the **\`k3s01\`** tunnel in the Cloudflare Zero Trust dashboard
   (*Networks → Tunnels*), pointing to Traefik like the existing hostnames. The tunnel
   is managed from the dashboard, not from Git, so ask someone in the [Direttivo](/docs/intro#contacts) to add it.

Cloudflare terminates HTTPS, so the \`Ingress\` only needs the plain \`web\` entrypoint:
no certificates in the cluster.

If only some people should open the app and it has no login of its own, use a
per-app \`oauth2-proxy\` (see \`apps/gatus/\` in \`polinetwork-cd\` for the current
pattern); a shared SSO gateway is planned in
[\`polinetwork-cd#34\`](https://github.com/PoliNetworkOrg/polinetwork-cd/pull/34)
(see [Protect an App with SSO](/docs/infrastructure/Guides/protect-an-app-with-sso)).

## Automatic image updates [#automatic-image-updates]
Flux can redeploy the app every time a new \`latest\` image is published, pinning the
image digest (see [how it works](/docs/infrastructure/getting-started/cloud-infrastructure/flux#automatic-image-updates)).  
This is an optional feature: the alternative is a fixed version or digest in
\`deployment.yaml\` (e.g. \`nginx:1.27.4\`), bumped with a PR.

<Callout type="warning">

Consider the following manifest:
\`\`\`yaml
      containers:
        - name: nginx
          image: nginx:latest
\`\`\`
the image would **not update** if you **don't follow** this guide, even though there is \`latest\`:
the node already has an image called \`nginx:latest\` and has no reason to pull it again.

</Callout>

The image must be **public** on GHCR: neither Flux nor the node use registry credentials.
Using the GHCR package \`ghcr.io/polinetworkorg/<image>\`:

1. Add a provider that tracks its \`latest\` tag:

\`\`\`yaml title="infrastructure/image-automation/image-providers.yaml"
---
apiVersion: fluxcd.controlplane.io/v1
kind: ResourceSetInputProvider
metadata:
  name: <app>-image
  namespace: flux-system
  annotations:
    fluxcd.controlplane.io/reconcileEvery: "6h"
spec:
  type: OCIArtifactTag
  url: oci://ghcr.io/polinetworkorg/<image>
  filter:
    includeTag: '^latest$'
    limit: 1
\`\`\`

2. Let the GitHub webhook trigger it:

\`\`\`yaml title="infrastructure/image-automation/receiver.yaml"
  resources:
    ...
    # [!code ++:3]
    - apiVersion: fluxcd.controlplane.io/v1
      kind: ResourceSetInputProvider
      name: <app>-image
\`\`\`

3. Replace \`clusters/k3s/apps/<k8s-namespace>.yaml\` with a \`ResourceSet\` that renders the
   same Kustomization, plus an \`images\` override with the digest:

\`\`\`yaml title="clusters/k3s/apps/<k8s-namespace>.yaml"
apiVersion: fluxcd.controlplane.io/v1
kind: ResourceSet
metadata:
  name: <k8s-namespace>
  namespace: flux-system
spec:
  inputStrategy:
    name: Permute
  inputsFrom:
    - kind: ResourceSetInputProvider
      name: <app>-image
  resources:
    - apiVersion: kustomize.toolkit.fluxcd.io/v1
      kind: Kustomization
      metadata:
        name: <k8s-namespace>
        namespace: flux-system
        annotations:
          # Never garbage-collect the app if the provider exports no inputs.
          fluxcd.controlplane.io/prune: disabled
      spec:
        dependsOn:
          - name: infrastructure-secret-stores
          - name: infrastructure-storage
          - name: infrastructure-traefik
        interval: 30m
        retryInterval: 1m
        timeout: 5m
        prune: true
        wait: true
        sourceRef:
          kind: GitRepository
          name: flux-system
        path: ./apps/<k8s-namespace>
        # [!code ++:4]
        images:
          - name: ghcr.io/polinetworkorg/<image>
            newTag: << inputs.<app>_image.tag | quote >>
            digest: << inputs.<app>_image.digest | quote >>
\`\`\`

<Callout type="caution" title="Input names">

The inputs are named after the provider, with hyphens turned into underscores:
the provider \`bot-ts-image\` becomes \`inputs.bot_ts_image\`.

</Callout>

In \`deployment.yaml\`, keep \`image: ghcr.io/polinetworkorg/<image>:latest\`: the \`name\`
under \`images\` must match it exactly, and Flux replaces it with the pinned digest.
See \`clusters/k3s/apps/web.yaml\` for a complete example.

## Options [#options]
These are some useful operations on existing apps.

### Disable an app [#disable-an-app]
To stop an app temporarily, **suspend** its Kustomization in the
[Flux Web UI](https://flux.polinetwork.org) and scale it down from the node:

\`\`\`sh
kubectl scale deployment/<app> -n <k8s-namespace> --replicas=0
\`\`\`

To bring it back, **resume** the Kustomization: Flux restores the replicas from Git.

### Remove an app [#remove-an-app]
1. Remove \`<k8s-namespace>.yaml\` from \`clusters/k3s/apps/kustomization.yaml\` and delete the
   file and the \`apps/<k8s-namespace>/\` folder. Remove its provider and receiver entry too,
   if it had automatic image updates.
2. Once merged, Flux deletes the app's resources, except the ones annotated with
   \`prune: disabled\`: the namespace, the PVCs and, for apps with automatic image
   updates, the generated Kustomization. Delete those by hand from the node once you're
   sure the data is not needed:

\`\`\`sh
kubectl delete kustomization <k8s-namespace> -n flux-system   # only for ResourceSet apps
kubectl delete namespace <k8s-namespace>
\`\`\`

Volume directories stay on disk anyway (\`reclaimPolicy: Retain\`), under
\`/srv/<fast|standard>/volumes/<k8s-namespace>/\`.

<Callout type="info">

The \`config.json\` files with \`"disabled": true\` you may find at the root of polinetwork-cd
belong to the old ArgoCD setup. Flux doesn't read them.

</Callout>
`,a={contents:[{heading:`introduction`,content:`We use k8s to deploy our applications, on our K3s node.  
Each app is a folder of plain k8s manifests in the
polinetwork-cd repository, tied
together with Kustomize. Helm Charts
are possible too, through a Flux \`HelmRelease\` (see \`infrastructure/external-secrets\` for an example).`},{heading:`introduction`,content:`You don't deploy from your machine: you open a PR, and once it's merged into \`main\`,
Flux applies it.  
Check minikube or K3s to run a k8s cluster on your machine for testing purposes.`},{heading:`introduction`,content:"To deploy our applications, we use Flux syncing the\n`clusters/k3s` folder of the `main` branch of\npolinetwork-cd."},{heading:`introduction`,content:`For more info, check out Flux.`},{heading:`procedure`,content:"Publish a Docker image with an **`arm64`** variant"},{heading:`procedure`,content:`Create the app folder`},{heading:`procedure`,content:`Register the app with Flux`},{heading:`procedure`,content:`Optionally, publish it on a domain, add secrets, add storage and enable automatic image updates`},{heading:`procedure`,content:`Open a PR into polinetwork-cd, wait for CI, merge (contact the IT team if you need access or a review)`},{heading:`procedure`,content:`Monitor the deploy on the Flux Web UI`},{heading:`procedure`,content:"The node is ARM64. An image built only for `amd64` can't run there, and the pod fails\nwith `exec format error`. Build a multi-arch image (see the\nweb workflow\nfor an example), or check that the third-party image you use publishes `linux/arm64`."},{heading:`create-the-app-folder`,content:`This is the crucial part, so make sure to follow it step-by-step.`},{heading:`create-the-app-folder`,content:`Clone polinetwork-cd repo`},{heading:`create-the-app-folder`,content:"Create a new branch (named as you like, e.g. `mc-server-deploy`)"},{heading:`create-the-app-folder`,content:`Create this minimal file structure:`},{heading:`create-the-app-folder`,content:"The `<k8s-namespace>` should be a slug (lowercase words separated by hyphens) identifier of the application/service you want to deploy."},{heading:`create-the-app-folder`,content:"Use the same `<k8s-namespace>` value for the folder name, the `Namespace` resource and\nthe `namespace` field of `kustomization.yaml`. You don't need to write the namespace in\nthe other manifests: Kustomize adds it."},{heading:`create-the-app-folder`,content:"The `prune: disabled` annotation keeps Flux from deleting the namespace, and with it\neverything inside, if the app is removed from Git by mistake."},{heading:`create-the-app-folder`,content:`A few rules we follow for every app:`},{heading:`create-the-app-folder`,content:`**Requests and limits.** Everything shares one node, so every container declares
its memory request and limit. Base the numbers on what the app actually uses
(\`kubectl top pods\`).`},{heading:`create-the-app-folder`,content:`**Probes.** The readiness probe is what makes rolling updates safe: without it,
Kubernetes kills the old pod before the new one is serving.`},{heading:`create-the-app-folder`,content:"**Apps with a volume** use `strategy: Recreate` instead (see Add Storage)."},{heading:`create-the-app-folder`,content:"Apps talk to each other through their Service:\n`http://<service>.<namespace>.svc.cluster.local:<port>`."},{heading:`register-the-app-with-flux`,content:"Flux only deploys the apps listed in `clusters/k3s/apps/`. Create a Flux\n`Kustomization` for the app:"},{heading:`register-the-app-with-flux`,content:"If the app needs another app to be up first (e.g. a database), add it to\n`dependsOn` (e.g. `- name: postgres`)."},{heading:`register-the-app-with-flux`,content:`Then add it to the list:`},{heading:`register-the-app-with-flux`,content:"If you want automatic image updates, write a `ResourceSet` instead of this\n`Kustomization`: see below."},{heading:`publish-it-on-a-domain`,content:`Public traffic arrives through the Cloudflare Tunnel to Traefik, which routes it by
hostname. Two things are needed.`},{heading:`publish-it-on-a-domain`,content:"An `Ingress` in the app folder (and in `kustomization.yaml`):"},{heading:`publish-it-on-a-domain`,content:`A public hostname on the **\`k3s01\`** tunnel in the Cloudflare Zero Trust dashboard
(*Networks → Tunnels*), pointing to Traefik like the existing hostnames. The tunnel
is managed from the dashboard, not from Git, so ask someone in the Direttivo to add it.`},{heading:`publish-it-on-a-domain`,content:"Cloudflare terminates HTTPS, so the `Ingress` only needs the plain `web` entrypoint:\nno certificates in the cluster."},{heading:`publish-it-on-a-domain`,content:"If only some people should open the app and it has no login of its own, use a\nper-app `oauth2-proxy` (see `apps/gatus/` in `polinetwork-cd` for the current\npattern); a shared SSO gateway is planned in\n`polinetwork-cd#34`\n(see Protect an App with SSO)."},{heading:`automatic-image-updates`,content:"Flux can redeploy the app every time a new `latest` image is published, pinning the\nimage digest (see how it works).  \nThis is an optional feature: the alternative is a fixed version or digest in\n`deployment.yaml` (e.g. `nginx:1.27.4`), bumped with a PR."},{heading:`automatic-image-updates`,content:`Consider the following manifest:`},{heading:`automatic-image-updates`,content:"the image would **not update** if you **don't follow** this guide, even though there is `latest`:\nthe node already has an image called `nginx:latest` and has no reason to pull it again."},{heading:`automatic-image-updates`,content:"The image must be **public** on GHCR: neither Flux nor the node use registry credentials.\nUsing the GHCR package `ghcr.io/polinetworkorg/<image>`:"},{heading:`automatic-image-updates`,content:"Add a provider that tracks its `latest` tag:"},{heading:`automatic-image-updates`,content:`Let the GitHub webhook trigger it:`},{heading:`automatic-image-updates`,content:"Replace `clusters/k3s/apps/<k8s-namespace>.yaml` with a `ResourceSet` that renders the\nsame Kustomization, plus an `images` override with the digest:"},{heading:`automatic-image-updates`,content:"The inputs are named after the provider, with hyphens turned into underscores:\nthe provider `bot-ts-image` becomes `inputs.bot_ts_image`."},{heading:`automatic-image-updates`,content:"In `deployment.yaml`, keep `image: ghcr.io/polinetworkorg/<image>:latest`: the `name`\nunder `images` must match it exactly, and Flux replaces it with the pinned digest.\nSee `clusters/k3s/apps/web.yaml` for a complete example."},{heading:`options`,content:`These are some useful operations on existing apps.`},{heading:`disable-an-app`,content:`To stop an app temporarily, **suspend** its Kustomization in the
Flux Web UI and scale it down from the node:`},{heading:`disable-an-app`,content:`To bring it back, **resume** the Kustomization: Flux restores the replicas from Git.`},{heading:`remove-an-app`,content:"Remove `<k8s-namespace>.yaml` from `clusters/k3s/apps/kustomization.yaml` and delete the\nfile and the `apps/<k8s-namespace>/` folder. Remove its provider and receiver entry too,\nif it had automatic image updates."},{heading:`remove-an-app`,content:`Once merged, Flux deletes the app's resources, except the ones annotated with
\`prune: disabled\`: the namespace, the PVCs and, for apps with automatic image
updates, the generated Kustomization. Delete those by hand from the node once you're
sure the data is not needed:`},{heading:`remove-an-app`,content:"Volume directories stay on disk anyway (`reclaimPolicy: Retain`), under\n`/srv/<fast|standard>/volumes/<k8s-namespace>/`."},{heading:`remove-an-app`,content:'The `config.json` files with `"disabled": true` you may find at the root of polinetwork-cd\nbelong to the old ArgoCD setup. Flux doesn\'t read them.'}],headings:[{id:`introduction`,content:`Introduction`},{id:`procedure`,content:`Procedure`},{id:`create-the-app-folder`,content:`Create the app folder`},{id:`register-the-app-with-flux`,content:`Register the app with Flux`},{id:`publish-it-on-a-domain`,content:`Publish it on a domain`},{id:`automatic-image-updates`,content:`Automatic image updates`},{id:`options`,content:`Options`},{id:`disable-an-app`,content:`Disable an app`},{id:`remove-an-app`,content:`Remove an app`}]},o=[{depth:2,url:`#introduction`,title:n.jsx(n.Fragment,{children:`Introduction`})},{depth:2,url:`#procedure`,title:n.jsx(n.Fragment,{children:`Procedure`})},{depth:3,url:`#create-the-app-folder`,title:n.jsx(n.Fragment,{children:`Create the app folder`})},{depth:3,url:`#register-the-app-with-flux`,title:n.jsx(n.Fragment,{children:`Register the app with Flux`})},{depth:3,url:`#publish-it-on-a-domain`,title:n.jsx(n.Fragment,{children:`Publish it on a domain`})},{depth:2,url:`#automatic-image-updates`,title:n.jsx(n.Fragment,{children:`Automatic image updates`})},{depth:2,url:`#options`,title:n.jsx(n.Fragment,{children:`Options`})},{depth:3,url:`#disable-an-app`,title:n.jsx(n.Fragment,{children:`Disable an app`})},{depth:3,url:`#remove-an-app`,title:n.jsx(n.Fragment,{children:`Remove an app`})}];function s(i){let t={a:`a`,br:`br`,code:`code`,em:`em`,h2:`h2`,h3:`h3`,li:`li`,ol:`ol`,p:`p`,pre:`pre`,span:`span`,strong:`strong`,ul:`ul`,...i.components},{Callout:r}=t;return r||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Callout`,!0),n.jsxs(n.Fragment,{children:[n.jsx(t.h2,{id:`introduction`,children:`Introduction`}),`
`,n.jsxs(t.p,{children:[`We use k8s to deploy our applications, on our `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/cloud-infrastructure/k3s-node`,children:`K3s node`}),`.`,n.jsx(t.br,{}),`
`,`Each app is a folder of plain k8s manifests in the
`,n.jsx(t.a,{href:`https://github.com/PoliNetworkOrg/polinetwork-cd/`,children:`polinetwork-cd`}),` repository, tied
together with `,n.jsx(t.a,{href:`https://kustomize.io/`,children:`Kustomize`}),`. `,n.jsx(t.a,{href:`https://helm.sh/docs/topics/charts/`,children:`Helm Charts`}),`
are possible too, through a Flux `,n.jsx(t.code,{children:`HelmRelease`}),` (see `,n.jsx(t.code,{children:`infrastructure/external-secrets`}),` for an example).`]}),`
`,n.jsxs(t.p,{children:[`You don't deploy from your machine: you open a PR, and once it's merged into `,n.jsx(t.code,{children:`main`}),`,
Flux applies it.`,n.jsx(t.br,{}),`
`,`Check `,n.jsx(t.a,{href:`https://minikube.sigs.k8s.io/docs/start/?arch=%2Flinux%2Fx86-64%2Fstable%2Fbinary+download`,children:`minikube`}),` or `,n.jsx(t.a,{href:`https://docs.k3s.io/quick-start`,children:`K3s`}),` to run a k8s cluster on your machine for testing purposes.`]}),`
`,n.jsxs(r,{type:`note`,title:`CD`,children:[n.jsxs(t.p,{children:[`To deploy our applications, we use `,n.jsx(t.a,{href:`https://fluxcd.io/flux/`,children:`Flux`}),` syncing the
`,n.jsx(t.code,{children:`clusters/k3s`}),` folder of the `,n.jsx(t.code,{children:`main`}),` branch of
`,n.jsx(t.a,{href:`https://github.com/PoliNetworkOrg/polinetwork-cd/`,children:`polinetwork-cd`}),`.`]}),n.jsxs(t.p,{children:[`For more info, check out `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/cloud-infrastructure/flux`,children:`Flux`}),`.`]})]}),`
`,n.jsx(t.h2,{id:`procedure`,children:`Procedure`}),`
`,n.jsxs(t.ol,{children:[`
`,n.jsxs(t.li,{children:[`Publish a `,n.jsx(t.a,{href:`https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-an-image/`,children:`Docker image`}),` with an `,n.jsx(t.strong,{children:n.jsx(t.code,{children:`arm64`})}),` variant`]}),`
`,n.jsx(t.li,{children:n.jsx(t.a,{href:`#create-the-app-folder`,children:`Create the app folder`})}),`
`,n.jsx(t.li,{children:n.jsx(t.a,{href:`#register-the-app-with-flux`,children:`Register the app with Flux`})}),`
`,n.jsxs(t.li,{children:[`Optionally, `,n.jsx(t.a,{href:`#publish-it-on-a-domain`,children:`publish it on a domain`}),`, `,n.jsx(t.a,{href:`/docs/infrastructure/Guides/add-a-new-secret`,children:`add secrets`}),`, `,n.jsx(t.a,{href:`/docs/infrastructure/Guides/add-storage`,children:`add storage`}),` and `,n.jsx(t.a,{href:`#automatic-image-updates`,children:`enable automatic image updates`})]}),`
`,n.jsxs(t.li,{children:[`Open a PR into polinetwork-cd, wait for CI, merge (contact the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),` if you need access or a review)`]}),`
`,n.jsxs(t.li,{children:[`Monitor the deploy on the `,n.jsx(t.a,{href:`https://flux.polinetwork.org`,children:`Flux Web UI`})]}),`
`]}),`
`,n.jsx(r,{type:`important`,title:`ARM64 images`,children:n.jsxs(t.p,{children:[`The node is ARM64. An image built only for `,n.jsx(t.code,{children:`amd64`}),` can't run there, and the pod fails
with `,n.jsx(t.code,{children:`exec format error`}),`. Build a multi-arch image (see the
`,n.jsx(t.a,{href:`https://github.com/PoliNetworkOrg/web/blob/main/.github/workflows/docker.yml`,children:`web workflow`}),`
for an example), or check that the third-party image you use publishes `,n.jsx(t.code,{children:`linux/arm64`}),`.`]})}),`
`,n.jsx(t.h3,{id:`create-the-app-folder`,children:`Create the app folder`}),`
`,n.jsx(t.p,{children:`This is the crucial part, so make sure to follow it step-by-step.`}),`
`,n.jsxs(t.ol,{children:[`
`,n.jsxs(t.li,{children:[`Clone `,n.jsx(t.a,{href:`https://github.com/PoliNetworkOrg/polinetwork-cd`,children:`polinetwork-cd`}),` repo`]}),`
`,n.jsxs(t.li,{children:[`Create a new branch (named as you like, e.g. `,n.jsx(t.code,{children:`mc-server-deploy`}),`)`]}),`
`,n.jsx(t.li,{children:`Create this minimal file structure:`}),`
`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{children:`🗀 apps`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{children:`└─ 🗀 <k8s-namespace>`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{children:`   ├── kustomization.yaml`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{children:`   ├── namespace.yaml`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{children:`   └── deployment.yaml`})})]})})}),`
`,n.jsxs(r,{type:`info`,children:[n.jsxs(t.p,{children:[`The `,n.jsx(t.code,{children:`<k8s-namespace>`}),` should be a slug (lowercase words separated by hyphens) identifier of the application/service you want to deploy.`]}),n.jsxs(t.p,{children:[`Use the same `,n.jsx(t.code,{children:`<k8s-namespace>`}),` value for the folder name, the `,n.jsx(t.code,{children:`Namespace`}),` resource and
the `,n.jsx(t.code,{children:`namespace`}),` field of `,n.jsx(t.code,{children:`kustomization.yaml`}),`. You don't need to write the namespace in
the other manifests: Kustomize adds it.`]})]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`apps/<k8s-namespace>/kustomization.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`kustomize.config.k8s.io/v1beta1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Kustomization`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`namespace`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<k8s-namespace>`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`resources`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`  - `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`namespace.yaml`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`  - `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`deployment.yaml`})]})]})})}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`apps/<k8s-namespace>/namespace.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`v1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Namespace`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<k8s-namespace>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  annotations`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    kustomize.toolkit.fluxcd.io/prune`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`disabled`})]})]})})}),`
`,n.jsxs(t.p,{children:[`The `,n.jsx(t.code,{children:`prune: disabled`}),` annotation keeps Flux from deleting the namespace, and with it
everything inside, if the app is removed from Git by mistake.`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`apps/<k8s-namespace>/deployment.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`v1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Service`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>-service`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`spec`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  selector`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    app`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  ports`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`http`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      port`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<port>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      targetPort`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<port>`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`---`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`apps/v1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Deployment`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`spec`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  replicas`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  strategy`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    type`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`RollingUpdate`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    rollingUpdate`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      maxUnavailable`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`0`}),n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`   # keep the old pod until the new one is ready`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      maxSurge`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  selector`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    matchLabels`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      app`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  template`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      labels`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        app`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    spec`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      containers`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`        - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          image`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`ghcr.io/polinetworkorg/<image>:latest`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          imagePullPolicy`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`IfNotPresent`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          ports`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`            - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`containerPort`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<port>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          readinessProbe`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            tcpSocket`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`              port`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<port>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            periodSeconds`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`5`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          livenessProbe`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            tcpSocket`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`              port`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<port>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            periodSeconds`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`10`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          resources`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            requests`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`              cpu`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`10m`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`              memory`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`128Mi`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            limits`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`              memory`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`256Mi`})]})]})})}),`
`,n.jsx(t.p,{children:`A few rules we follow for every app:`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsxs(t.li,{children:[n.jsx(t.strong,{children:`Requests and limits.`}),` Everything shares one node, so every container declares
its memory request and limit. Base the numbers on what the app actually uses
(`,n.jsx(t.code,{children:`kubectl top pods`}),`).`]}),`
`,n.jsxs(t.li,{children:[n.jsx(t.strong,{children:`Probes.`}),` The readiness probe is what makes rolling updates safe: without it,
Kubernetes kills the old pod before the new one is serving.`]}),`
`,n.jsxs(t.li,{children:[n.jsx(t.strong,{children:`Apps with a volume`}),` use `,n.jsx(t.code,{children:`strategy: Recreate`}),` instead (see `,n.jsx(t.a,{href:`/docs/infrastructure/Guides/add-storage`,children:`Add Storage`}),`).`]}),`
`,n.jsxs(t.li,{children:[`Apps talk to each other through their Service:
`,n.jsx(t.code,{children:`http://<service>.<namespace>.svc.cluster.local:<port>`}),`.`]}),`
`]}),`
`,n.jsx(t.h3,{id:`register-the-app-with-flux`,children:`Register the app with Flux`}),`
`,n.jsxs(t.p,{children:[`Flux only deploys the apps listed in `,n.jsx(t.code,{children:`clusters/k3s/apps/`}),`. Create a Flux
`,n.jsx(t.code,{children:`Kustomization`}),` for the app:`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`clusters/k3s/apps/<k8s-namespace>.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`kustomize.toolkit.fluxcd.io/v1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Kustomization`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<k8s-namespace>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  namespace`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`flux-system`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`spec`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  dependsOn`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-secret-stores`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-storage`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-traefik`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  interval`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`30m`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  retryInterval`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`1m`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  timeout`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`5m`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  prune`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`true`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  wait`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`true`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  sourceRef`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`GitRepository`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`flux-system`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  path`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`./apps/<k8s-namespace>`})]})]})})}),`
`,n.jsxs(t.p,{children:[`If the app needs another app to be up first (e.g. a database), add it to
`,n.jsx(t.code,{children:`dependsOn`}),` (e.g. `,n.jsx(t.code,{children:`- name: postgres`}),`).`]}),`
`,n.jsx(t.p,{children:`Then add it to the list:`}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark has-diff`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`clusters/k3s/apps/kustomization.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`resources`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`  - `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`admin.yaml`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`  ...`})}),`
`,n.jsxs(t.span,{className:`line diff add`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`  - `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<k8s-namespace>.yaml`})]})]})})}),`
`,n.jsxs(t.p,{children:[`If you want automatic image updates, write a `,n.jsx(t.code,{children:`ResourceSet`}),` instead of this
`,n.jsx(t.code,{children:`Kustomization`}),`: see `,n.jsx(t.a,{href:`#automatic-image-updates`,children:`below`}),`.`]}),`
`,n.jsx(t.h3,{id:`publish-it-on-a-domain`,children:`Publish it on a domain`}),`
`,n.jsx(t.p,{children:`Public traffic arrives through the Cloudflare Tunnel to Traefik, which routes it by
hostname. Two things are needed.`}),`
`,n.jsxs(t.ol,{children:[`
`,n.jsxs(t.li,{children:[`An `,n.jsx(t.code,{children:`Ingress`}),` in the app folder (and in `,n.jsx(t.code,{children:`kustomization.yaml`}),`):`]}),`
`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`apps/<k8s-namespace>/ingress.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`networking.k8s.io/v1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Ingress`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  annotations`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    traefik.ingress.kubernetes.io/router.entrypoints`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`web`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`spec`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  ingressClassName`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`traefik`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  rules`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`host`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<hostname>.polinetwork.org`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      http`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        paths`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`          - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`path`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`/`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            pathType`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Prefix`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            backend`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`              service`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`                name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>-service`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`                port`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`                  number`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<port>`})]})]})})}),`
`,n.jsxs(t.ol,{start:`2`,children:[`
`,n.jsxs(t.li,{children:[`A public hostname on the `,n.jsx(t.strong,{children:n.jsx(t.code,{children:`k3s01`})}),` tunnel in the Cloudflare Zero Trust dashboard
(`,n.jsx(t.em,{children:`Networks → Tunnels`}),`), pointing to Traefik like the existing hostnames. The tunnel
is managed from the dashboard, not from Git, so ask someone in the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`Direttivo`}),` to add it.`]}),`
`]}),`
`,n.jsxs(t.p,{children:[`Cloudflare terminates HTTPS, so the `,n.jsx(t.code,{children:`Ingress`}),` only needs the plain `,n.jsx(t.code,{children:`web`}),` entrypoint:
no certificates in the cluster.`]}),`
`,n.jsxs(t.p,{children:[`If only some people should open the app and it has no login of its own, use a
per-app `,n.jsx(t.code,{children:`oauth2-proxy`}),` (see `,n.jsx(t.code,{children:`apps/gatus/`}),` in `,n.jsx(t.code,{children:`polinetwork-cd`}),` for the current
pattern); a shared SSO gateway is planned in
`,n.jsx(t.a,{href:`https://github.com/PoliNetworkOrg/polinetwork-cd/pull/34`,children:n.jsx(t.code,{children:`polinetwork-cd#34`})}),`
(see `,n.jsx(t.a,{href:`/docs/infrastructure/Guides/protect-an-app-with-sso`,children:`Protect an App with SSO`}),`).`]}),`
`,n.jsx(t.h2,{id:`automatic-image-updates`,children:`Automatic image updates`}),`
`,n.jsxs(t.p,{children:[`Flux can redeploy the app every time a new `,n.jsx(t.code,{children:`latest`}),` image is published, pinning the
image digest (see `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/cloud-infrastructure/flux#automatic-image-updates`,children:`how it works`}),`).`,n.jsx(t.br,{}),`
`,`This is an optional feature: the alternative is a fixed version or digest in
`,n.jsx(t.code,{children:`deployment.yaml`}),` (e.g. `,n.jsx(t.code,{children:`nginx:1.27.4`}),`), bumped with a PR.`]}),`
`,n.jsxs(r,{type:`warning`,children:[n.jsx(t.p,{children:`Consider the following manifest:`}),n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      containers`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`        - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`nginx`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          image`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`nginx:latest`})]})]})})}),n.jsxs(t.p,{children:[`the image would `,n.jsx(t.strong,{children:`not update`}),` if you `,n.jsx(t.strong,{children:`don't follow`}),` this guide, even though there is `,n.jsx(t.code,{children:`latest`}),`:
the node already has an image called `,n.jsx(t.code,{children:`nginx:latest`}),` and has no reason to pull it again.`]})]}),`
`,n.jsxs(t.p,{children:[`The image must be `,n.jsx(t.strong,{children:`public`}),` on GHCR: neither Flux nor the node use registry credentials.
Using the GHCR package `,n.jsx(t.code,{children:`ghcr.io/polinetworkorg/<image>`}),`:`]}),`
`,n.jsxs(t.ol,{children:[`
`,n.jsxs(t.li,{children:[`Add a provider that tracks its `,n.jsx(t.code,{children:`latest`}),` tag:`]}),`
`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`infrastructure/image-automation/image-providers.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`---`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`fluxcd.controlplane.io/v1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`ResourceSetInputProvider`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>-image`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  namespace`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`flux-system`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  annotations`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    fluxcd.controlplane.io/reconcileEvery`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`"6h"`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`spec`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  type`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`OCIArtifactTag`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  url`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`oci://ghcr.io/polinetworkorg/<image>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  filter`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    includeTag`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`'^latest$'`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    limit`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`1`})]})]})})}),`
`,n.jsxs(t.ol,{start:`2`,children:[`
`,n.jsx(t.li,{children:`Let the GitHub webhook trigger it:`}),`
`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark has-diff`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`infrastructure/image-automation/receiver.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  resources`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`    ...`})}),`
`,n.jsxs(t.span,{className:`line diff add`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`fluxcd.controlplane.io/v1`})]}),`
`,n.jsxs(t.span,{className:`line diff add`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`ResourceSetInputProvider`})]}),`
`,n.jsxs(t.span,{className:`line diff add`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>-image`})]})]})})}),`
`,n.jsxs(t.ol,{start:`3`,children:[`
`,n.jsxs(t.li,{children:[`Replace `,n.jsx(t.code,{children:`clusters/k3s/apps/<k8s-namespace>.yaml`}),` with a `,n.jsx(t.code,{children:`ResourceSet`}),` that renders the
same Kustomization, plus an `,n.jsx(t.code,{children:`images`}),` override with the digest:`]}),`
`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark has-diff`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,title:`clusters/k3s/apps/<k8s-namespace>.yaml`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`fluxcd.controlplane.io/v1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`ResourceSet`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<k8s-namespace>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  namespace`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`flux-system`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`spec`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  inputStrategy`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`    name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Permute`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  inputsFrom`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`ResourceSetInputProvider`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<app>-image`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`  resources`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`    - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`apiVersion`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`kustomize.toolkit.fluxcd.io/v1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`Kustomization`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      metadata`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<k8s-namespace>`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        namespace`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`flux-system`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        annotations`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`          # Never garbage-collect the app if the provider exports no inputs.`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          fluxcd.controlplane.io/prune`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`disabled`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`      spec`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        dependsOn`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`          - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-secret-stores`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`          - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-storage`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`          - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`infrastructure-traefik`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        interval`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`30m`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        retryInterval`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`1m`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        timeout`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`5m`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        prune`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`true`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        wait`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`true`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        sourceRef`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          kind`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`GitRepository`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`          name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`flux-system`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        path`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`./apps/<k8s-namespace>`})]}),`
`,n.jsxs(t.span,{className:`line diff add`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`        images`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`:`})]}),`
`,n.jsxs(t.span,{className:`line diff add`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`          - `}),n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`name`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`ghcr.io/polinetworkorg/<image>`})]}),`
`,n.jsxs(t.span,{className:`line diff add`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            newTag`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<< inputs.<app>_image.tag | quote >>`})]}),`
`,n.jsxs(t.span,{className:`line diff add`,children:[n.jsx(t.span,{style:{"--shiki-light":`#22863A`,"--shiki-dark":`#85E89D`},children:`            digest`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`: `}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`<< inputs.<app>_image.digest | quote >>`})]})]})})}),`
`,n.jsx(r,{type:`caution`,title:`Input names`,children:n.jsxs(t.p,{children:[`The inputs are named after the provider, with hyphens turned into underscores:
the provider `,n.jsx(t.code,{children:`bot-ts-image`}),` becomes `,n.jsx(t.code,{children:`inputs.bot_ts_image`}),`.`]})}),`
`,n.jsxs(t.p,{children:[`In `,n.jsx(t.code,{children:`deployment.yaml`}),`, keep `,n.jsx(t.code,{children:`image: ghcr.io/polinetworkorg/<image>:latest`}),`: the `,n.jsx(t.code,{children:`name`}),`
under `,n.jsx(t.code,{children:`images`}),` must match it exactly, and Flux replaces it with the pinned digest.
See `,n.jsx(t.code,{children:`clusters/k3s/apps/web.yaml`}),` for a complete example.`]}),`
`,n.jsx(t.h2,{id:`options`,children:`Options`}),`
`,n.jsx(t.p,{children:`These are some useful operations on existing apps.`}),`
`,n.jsx(t.h3,{id:`disable-an-app`,children:`Disable an app`}),`
`,n.jsxs(t.p,{children:[`To stop an app temporarily, `,n.jsx(t.strong,{children:`suspend`}),` its Kustomization in the
`,n.jsx(t.a,{href:`https://flux.polinetwork.org`,children:`Flux Web UI`}),` and scale it down from the node:`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsx(t.code,{children:n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` scale`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` deployment/`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`ap`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`p`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`k8s-namespac`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --replicas=0`})]})})})}),`
`,n.jsxs(t.p,{children:[`To bring it back, `,n.jsx(t.strong,{children:`resume`}),` the Kustomization: Flux restores the replicas from Git.`]}),`
`,n.jsx(t.h3,{id:`remove-an-app`,children:`Remove an app`}),`
`,n.jsxs(t.ol,{children:[`
`,n.jsxs(t.li,{children:[`Remove `,n.jsx(t.code,{children:`<k8s-namespace>.yaml`}),` from `,n.jsx(t.code,{children:`clusters/k3s/apps/kustomization.yaml`}),` and delete the
file and the `,n.jsx(t.code,{children:`apps/<k8s-namespace>/`}),` folder. Remove its provider and receiver entry too,
if it had automatic image updates.`]}),`
`,n.jsxs(t.li,{children:[`Once merged, Flux deletes the app's resources, except the ones annotated with
`,n.jsx(t.code,{children:`prune: disabled`}),`: the namespace, the PVCs and, for apps with automatic image
updates, the generated Kustomization. Delete those by hand from the node once you're
sure the data is not needed:`]}),`
`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` delete`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` kustomization`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`k8s-namespac`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` flux-system`}),n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`   # only for ResourceSet apps`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` delete`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` namespace`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`k8s-namespac`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`})]})]})})}),`
`,n.jsxs(t.p,{children:[`Volume directories stay on disk anyway (`,n.jsx(t.code,{children:`reclaimPolicy: Retain`}),`), under
`,n.jsx(t.code,{children:`/srv/<fast|standard>/volumes/<k8s-namespace>/`}),`.`]}),`
`,n.jsx(r,{type:`info`,children:n.jsxs(t.p,{children:[`The `,n.jsx(t.code,{children:`config.json`}),` files with `,n.jsx(t.code,{children:`"disabled": true`}),` you may find at the root of polinetwork-cd
belong to the old ArgoCD setup. Flux doesn't read them.`]})})]})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};