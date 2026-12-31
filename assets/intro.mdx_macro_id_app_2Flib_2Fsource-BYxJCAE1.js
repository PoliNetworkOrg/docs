import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`Quick Start`,description:`Quick checklist of tools and configuration needed for day-to-day Kubernetes operations.`},e=`Keep in mind that the aim of this guide is not to provide a complete overview of all the commands in the k8s ecosystem, but merely to give an easy-to-read handbook on the basics.

## Tools needed [#tools-needed]
If you want to monitor or make changes to the pods:
- Cloudflare WARP and an SSH client (\`kubectl\` runs on the node)

If you want to manage secrets:
- Azure CLI

If you want to make changes to the infrastructure:
- Terraform
- [Pre-Commits](https://github.com/antonbabenko/pre-commit-terraform)
- Ansible, only for changes to the node itself

## Configure the tools [#configure-the-tools]
- Connect WARP to PoliNetwork's Cloudflare Zero Trust organization
- SSH into the node with \`ssh pnadmin@10.43.1.4\`
- Run kubectl as \`k3s kubectl\` (or add the alias \`alias kubectl='k3s kubectl'\`)
- Log in to the Azure CLI with \`az login\`

The full procedure is in [Setup](/docs/infrastructure/getting-started/setup).
For day-to-day operations, see [Monitoring](/docs/infrastructure/getting-started/k8s-basics/day-to-day/monitoring) and [Open a Shell in a Pod](/docs/infrastructure/getting-started/k8s-basics/day-to-day/ssh).
`,a={contents:[{heading:void 0,content:`Keep in mind that the aim of this guide is not to provide a complete overview of all the commands in the k8s ecosystem, but merely to give an easy-to-read handbook on the basics.`},{heading:`tools-needed`,content:`If you want to monitor or make changes to the pods:`},{heading:`tools-needed`,content:"Cloudflare WARP and an SSH client (`kubectl` runs on the node)"},{heading:`tools-needed`,content:`If you want to manage secrets:`},{heading:`tools-needed`,content:`Azure CLI`},{heading:`tools-needed`,content:`If you want to make changes to the infrastructure:`},{heading:`tools-needed`,content:`Terraform`},{heading:`tools-needed`,content:`Pre-Commits`},{heading:`tools-needed`,content:`Ansible, only for changes to the node itself`},{heading:`configure-the-tools`,content:`Connect WARP to PoliNetwork's Cloudflare Zero Trust organization`},{heading:`configure-the-tools`,content:"SSH into the node with `ssh pnadmin@10.43.1.4`"},{heading:`configure-the-tools`,content:"Run kubectl as `k3s kubectl` (or add the alias `alias kubectl='k3s kubectl'`)"},{heading:`configure-the-tools`,content:"Log in to the Azure CLI with `az login`"},{heading:`configure-the-tools`,content:`The full procedure is in Setup.
For day-to-day operations, see Monitoring and Open a Shell in a Pod.`}],headings:[{id:`tools-needed`,content:`Tools needed`},{id:`configure-the-tools`,content:`Configure the tools`}]},o=[{depth:2,url:`#tools-needed`,title:n.jsx(n.Fragment,{children:`Tools needed`})},{depth:2,url:`#configure-the-tools`,title:n.jsx(n.Fragment,{children:`Configure the tools`})}];function s(i){let t={a:`a`,code:`code`,h2:`h2`,li:`li`,p:`p`,ul:`ul`,...i.components};return n.jsxs(n.Fragment,{children:[n.jsx(t.p,{children:`Keep in mind that the aim of this guide is not to provide a complete overview of all the commands in the k8s ecosystem, but merely to give an easy-to-read handbook on the basics.`}),`
`,n.jsx(t.h2,{id:`tools-needed`,children:`Tools needed`}),`
`,n.jsx(t.p,{children:`If you want to monitor or make changes to the pods:`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsxs(t.li,{children:[`Cloudflare WARP and an SSH client (`,n.jsx(t.code,{children:`kubectl`}),` runs on the node)`]}),`
`]}),`
`,n.jsx(t.p,{children:`If you want to manage secrets:`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsx(t.li,{children:`Azure CLI`}),`
`]}),`
`,n.jsx(t.p,{children:`If you want to make changes to the infrastructure:`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsx(t.li,{children:`Terraform`}),`
`,n.jsx(t.li,{children:n.jsx(t.a,{href:`https://github.com/antonbabenko/pre-commit-terraform`,children:`Pre-Commits`})}),`
`,n.jsx(t.li,{children:`Ansible, only for changes to the node itself`}),`
`]}),`
`,n.jsx(t.h2,{id:`configure-the-tools`,children:`Configure the tools`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsx(t.li,{children:`Connect WARP to PoliNetwork's Cloudflare Zero Trust organization`}),`
`,n.jsxs(t.li,{children:[`SSH into the node with `,n.jsx(t.code,{children:`ssh pnadmin@10.43.1.4`})]}),`
`,n.jsxs(t.li,{children:[`Run kubectl as `,n.jsx(t.code,{children:`k3s kubectl`}),` (or add the alias `,n.jsx(t.code,{children:`alias kubectl='k3s kubectl'`}),`)`]}),`
`,n.jsxs(t.li,{children:[`Log in to the Azure CLI with `,n.jsx(t.code,{children:`az login`})]}),`
`]}),`
`,n.jsxs(t.p,{children:[`The full procedure is in `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/setup`,children:`Setup`}),`.
For day-to-day operations, see `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/k8s-basics/day-to-day/monitoring`,children:`Monitoring`}),` and `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/k8s-basics/day-to-day/ssh`,children:`Open a Shell in a Pod`}),`.`]})]})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};