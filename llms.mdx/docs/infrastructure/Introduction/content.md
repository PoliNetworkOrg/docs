# Infrastructure Overview (/docs/infrastructure/Introduction)

Let's discover **PoliNetwork's Infrastructure in less than 5 minutes**.

## Getting Started [#getting-started]

### Where [#where]

Our infrastructure is deployed on Azure West Europe (Amsterdam).
The Azure resources are described in Terraform (IaC) in the
[terraform](https://github.com/polinetworkorg/terraform) repository.

### What [#what]

Production runs on **K3s**, a lightweight Kubernetes distribution, installed on
a single Azure ARM64 VM called `k3s01`. Around it there are a few Azure services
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
`polinetwork-cd` repository is always the source of truth for what is running.

Why K3s instead of a managed cluster?
Until October 2026 we ran on AKS (Azure Kubernetes Service). K3s gives us the
same Kubernetes API on one VM that we fully control and size ourselves, and it
drops our dependency on AKS-specific add-ons (Azure CSI drivers, Longhorn, ArgoCD).

<Callout type="note" title="Legacy AKS">

The AKS cluster `aks-polinetwork` was decommissioned after the migration to K3s
in October 2026 and removed from the `environments/legacy` Terraform root (which
now keeps only shared Azure resources).
If you find instructions mentioning `az aks get-credentials`, ArgoCD,
`SecretProviderClass` or Longhorn (e.g. in old READMEs), they refer to the old AKS setup.

</Callout>

## About this documentation [#about-this-documentation]

<Callout type="important">

Most of the docs explain procedures with `kubectl`, which you run on the K3s node
over SSH, and with the Azure CLI, which you use for Key Vault secrets.
Make sure to [set up your access](/docs/infrastructure/getting-started/setup) to follow along.

</Callout>

The best place to start is going through the [Getting Started](/docs/infrastructure/getting-started/setup) section to get a high level overview of how things are organized.  
If you're looking for a guide on how to achieve a specific outcome, you can look in the [Guides](/docs/infrastructure/Guides/deploy-a-new-app).  
If you need access, permissions, or help, see [Contacts](/docs/intro#contacts).
