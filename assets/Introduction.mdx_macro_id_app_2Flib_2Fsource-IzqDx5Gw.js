import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`Infrastructure Overview`,description:`High-level overview of PoliNetwork's Azure, K3s, Ansible, and Flux infrastructure.`},e=`Let's discover **PoliNetwork's Infrastructure in less than 5 minutes**.

## Getting Started [#getting-started]

### Where [#where]

Our infrastructure is deployed on Azure West Europe (Amsterdam).
The Azure resources are described in Terraform (IaC) in the
[terraform](https://github.com/polinetworkorg/terraform) repository.

### What [#what]

Production runs on **K3s**, a lightweight Kubernetes distribution, installed on
a single Azure ARM64 VM called \`k3s01\`. Around it there are a few Azure services
(Key Vault, Managed Disks, Blob Storage, Entra ID) and Cloudflare, which
publishes our websites through a tunnel and gives us SSH access to the VM.

Three layers, three tools:

| Layer | Tool | Repository |
|-------|------|------------|
| Azure resources (VM, disks, network, Key Vaults, identities) | Terraform | [terraform](https://github.com/polinetworkorg/terraform) |
| The VM itself (disks, firewall, K3s, backups) | Ansible | [polinetwork-cd/ansible](https://github.com/polinetworkorg/polinetwork-cd/tree/main/ansible) |
| Everything running inside Kubernetes | Flux (GitOps) | [polinetwork-cd](https://github.com/polinetworkorg/polinetwork-cd) |

### Why [#why]

Why Kubernetes on a single VM instead of plain Docker?
Kubernetes gives us declarative deployments, rolling updates, health checks and
per-application resource limits. Flux keeps the cluster in sync with Git, so the
\`polinetwork-cd\` repository is always the source of truth for what is running.

Why K3s instead of a managed cluster?
Until October 2026 we ran on AKS (Azure Kubernetes Service). K3s gives us the
same Kubernetes API on one VM that we fully control and size ourselves, and it
drops our dependency on AKS-specific add-ons (Azure CSI drivers, Longhorn, ArgoCD).

<Callout type="note" title="Legacy AKS">

The AKS cluster \`aks-polinetwork\` was decommissioned after the migration to K3s
in October 2026 and removed from the \`environments/legacy\` Terraform root (which
now keeps only shared Azure resources).
If you find instructions mentioning \`az aks get-credentials\`, ArgoCD,
\`SecretProviderClass\` or Longhorn (e.g. in old READMEs), they refer to the old AKS setup.

</Callout>

## About this documentation [#about-this-documentation]

<Callout type="important">

Most of the docs explain procedures with \`kubectl\`, which you run on the K3s node
over SSH, and with the Azure CLI, which you use for Key Vault secrets.
Make sure to [set up your access](/docs/infrastructure/getting-started/setup) to follow along.

</Callout>

The best place to start is going through the [Getting Started](/docs/infrastructure/getting-started/setup) section to get a high level overview of how things are organized.  
If you're looking for a guide on how to achieve a specific outcome, you can look in the [Guides](/docs/infrastructure/Guides/deploy-a-new-app).  
If you need access, permissions, or help, see [Contacts](/docs/intro#contacts).
`,a={contents:[{heading:void 0,content:`Let's discover **PoliNetwork's Infrastructure in less than 5 minutes**.`},{heading:`where`,content:`Our infrastructure is deployed on Azure West Europe (Amsterdam).
The Azure resources are described in Terraform (IaC) in the
terraform repository.`},{heading:`what`,content:`Production runs on **K3s**, a lightweight Kubernetes distribution, installed on
a single Azure ARM64 VM called \`k3s01\`. Around it there are a few Azure services
(Key Vault, Managed Disks, Blob Storage, Entra ID) and Cloudflare, which
publishes our websites through a tunnel and gives us SSH access to the VM.`},{heading:`what`,content:`Three layers, three tools:`},{heading:`what`,content:`| Layer                                                        | Tool      | Repository |
| ------------------------------------------------------------ | --------- | ---------- |
| Azure resources (VM, disks, network, Key Vaults, identities) | Terraform | terraform  |`,table:`table-0`},{heading:`what`,content:`| Layer                                         | Tool    | Repository             |
| --------------------------------------------- | ------- | ---------------------- |
| The VM itself (disks, firewall, K3s, backups) | Ansible | polinetwork-cd/ansible |`,table:`table-0`},{heading:`what`,content:`| Layer                                | Tool          | Repository     |
| ------------------------------------ | ------------- | -------------- |
| Everything running inside Kubernetes | Flux (GitOps) | polinetwork-cd |`,table:`table-0`},{heading:`why`,content:`Why Kubernetes on a single VM instead of plain Docker?
Kubernetes gives us declarative deployments, rolling updates, health checks and
per-application resource limits. Flux keeps the cluster in sync with Git, so the
\`polinetwork-cd\` repository is always the source of truth for what is running.`},{heading:`why`,content:`Why K3s instead of a managed cluster?
Until October 2026 we ran on AKS (Azure Kubernetes Service). K3s gives us the
same Kubernetes API on one VM that we fully control and size ourselves, and it
drops our dependency on AKS-specific add-ons (Azure CSI drivers, Longhorn, ArgoCD).`},{heading:`why`,content:"The AKS cluster `aks-polinetwork` was decommissioned after the migration to K3s\nin October 2026 and removed from the `environments/legacy` Terraform root (which\nnow keeps only shared Azure resources).\nIf you find instructions mentioning `az aks get-credentials`, ArgoCD,\n`SecretProviderClass` or Longhorn (e.g. in old READMEs), they refer to the old AKS setup."},{heading:`about-this-documentation`,content:`Most of the docs explain procedures with \`kubectl\`, which you run on the K3s node
over SSH, and with the Azure CLI, which you use for Key Vault secrets.
Make sure to set up your access to follow along.`},{heading:`about-this-documentation`,content:`The best place to start is going through the Getting Started section to get a high level overview of how things are organized.  
If you're looking for a guide on how to achieve a specific outcome, you can look in the Guides.  
If you need access, permissions, or help, see Contacts.`}],headings:[{id:`getting-started`,content:`Getting Started`},{id:`where`,content:`Where`},{id:`what`,content:`What`},{id:`why`,content:`Why`},{id:`about-this-documentation`,content:`About this documentation`}]},o=[{depth:2,url:`#getting-started`,title:n.jsx(n.Fragment,{children:`Getting Started`})},{depth:3,url:`#where`,title:n.jsx(n.Fragment,{children:`Where`})},{depth:3,url:`#what`,title:n.jsx(n.Fragment,{children:`What`})},{depth:3,url:`#why`,title:n.jsx(n.Fragment,{children:`Why`})},{depth:2,url:`#about-this-documentation`,title:n.jsx(n.Fragment,{children:`About this documentation`})}];function s(i){let t={a:`a`,br:`br`,code:`code`,h2:`h2`,h3:`h3`,p:`p`,strong:`strong`,table:`table`,tbody:`tbody`,td:`td`,th:`th`,thead:`thead`,tr:`tr`,...i.components},{Callout:r}=t;return r||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Callout`,!0),n.jsxs(n.Fragment,{children:[n.jsxs(t.p,{children:[`Let's discover `,n.jsx(t.strong,{children:`PoliNetwork's Infrastructure in less than 5 minutes`}),`.`]}),`
`,n.jsx(t.h2,{id:`getting-started`,children:`Getting Started`}),`
`,n.jsx(t.h3,{id:`where`,children:`Where`}),`
`,n.jsxs(t.p,{children:[`Our infrastructure is deployed on Azure West Europe (Amsterdam).
The Azure resources are described in Terraform (IaC) in the
`,n.jsx(t.a,{href:`https://github.com/polinetworkorg/terraform`,children:`terraform`}),` repository.`]}),`
`,n.jsx(t.h3,{id:`what`,children:`What`}),`
`,n.jsxs(t.p,{children:[`Production runs on `,n.jsx(t.strong,{children:`K3s`}),`, a lightweight Kubernetes distribution, installed on
a single Azure ARM64 VM called `,n.jsx(t.code,{children:`k3s01`}),`. Around it there are a few Azure services
(Key Vault, Managed Disks, Blob Storage, Entra ID) and Cloudflare, which
publishes our websites through a tunnel and gives us SSH access to the VM.`]}),`
`,n.jsx(t.p,{children:`Three layers, three tools:`}),`
`,n.jsxs(t.table,{children:[n.jsx(t.thead,{children:n.jsxs(t.tr,{children:[n.jsx(t.th,{children:`Layer`}),n.jsx(t.th,{children:`Tool`}),n.jsx(t.th,{children:`Repository`})]})}),n.jsxs(t.tbody,{children:[n.jsxs(t.tr,{children:[n.jsx(t.td,{children:`Azure resources (VM, disks, network, Key Vaults, identities)`}),n.jsx(t.td,{children:`Terraform`}),n.jsx(t.td,{children:n.jsx(t.a,{href:`https://github.com/polinetworkorg/terraform`,children:`terraform`})})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:`The VM itself (disks, firewall, K3s, backups)`}),n.jsx(t.td,{children:`Ansible`}),n.jsx(t.td,{children:n.jsx(t.a,{href:`https://github.com/polinetworkorg/polinetwork-cd/tree/main/ansible`,children:`polinetwork-cd/ansible`})})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:`Everything running inside Kubernetes`}),n.jsx(t.td,{children:`Flux (GitOps)`}),n.jsx(t.td,{children:n.jsx(t.a,{href:`https://github.com/polinetworkorg/polinetwork-cd`,children:`polinetwork-cd`})})]})]})]}),`
`,n.jsx(t.h3,{id:`why`,children:`Why`}),`
`,n.jsxs(t.p,{children:[`Why Kubernetes on a single VM instead of plain Docker?
Kubernetes gives us declarative deployments, rolling updates, health checks and
per-application resource limits. Flux keeps the cluster in sync with Git, so the
`,n.jsx(t.code,{children:`polinetwork-cd`}),` repository is always the source of truth for what is running.`]}),`
`,n.jsx(t.p,{children:`Why K3s instead of a managed cluster?
Until October 2026 we ran on AKS (Azure Kubernetes Service). K3s gives us the
same Kubernetes API on one VM that we fully control and size ourselves, and it
drops our dependency on AKS-specific add-ons (Azure CSI drivers, Longhorn, ArgoCD).`}),`
`,n.jsx(r,{type:`note`,title:`Legacy AKS`,children:n.jsxs(t.p,{children:[`The AKS cluster `,n.jsx(t.code,{children:`aks-polinetwork`}),` was decommissioned after the migration to K3s
in October 2026 and removed from the `,n.jsx(t.code,{children:`environments/legacy`}),` Terraform root (which
now keeps only shared Azure resources).
If you find instructions mentioning `,n.jsx(t.code,{children:`az aks get-credentials`}),`, ArgoCD,
`,n.jsx(t.code,{children:`SecretProviderClass`}),` or Longhorn (e.g. in old READMEs), they refer to the old AKS setup.`]})}),`
`,n.jsx(t.h2,{id:`about-this-documentation`,children:`About this documentation`}),`
`,n.jsx(r,{type:`important`,children:n.jsxs(t.p,{children:[`Most of the docs explain procedures with `,n.jsx(t.code,{children:`kubectl`}),`, which you run on the K3s node
over SSH, and with the Azure CLI, which you use for Key Vault secrets.
Make sure to `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/setup`,children:`set up your access`}),` to follow along.`]})}),`
`,n.jsxs(t.p,{children:[`The best place to start is going through the `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/setup`,children:`Getting Started`}),` section to get a high level overview of how things are organized.`,n.jsx(t.br,{}),`
`,`If you're looking for a guide on how to achieve a specific outcome, you can look in the `,n.jsx(t.a,{href:`/docs/infrastructure/Guides/deploy-a-new-app`,children:`Guides`}),`.`,n.jsx(t.br,{}),`
`,`If you need access, permissions, or help, see `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`Contacts`}),`.`]})]})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};