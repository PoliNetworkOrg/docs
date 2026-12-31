# K3s Node (/docs/infrastructure/getting-started/cloud-infrastructure/k3s-node)

## Overview [#overview]

Production runs on a single VM, **`k3s01`**, created by Terraform
(`environments/k3s`) and configured by the Ansible playbooks in
[`polinetwork-cd/ansible`](https://github.com/polinetworkorg/polinetwork-cd/tree/main/ansible).

| | |
|---|---|
| Size | `Standard_E2ps_v6` (ARM64), West Europe, zone 1 |
| OS | Debian 13 ARM64 |
| Private IP | `10.43.1.4` (NSG denies all inbound traffic except WireGuard UDP 48726) |
| Kubernetes | K3s, single server node, pinned version (see `ansible/vars/main.yml`) |
| Admin user | `pnadmin` |

<Callout type="important" title="ARM64">

The node is ARM64. Every image we deploy must have a `linux/arm64` variant,
otherwise the pod fails with `exec format error`. Our GitHub workflows publish
multi-arch images (`amd64` + `arm64`) for this reason.

</Callout>

## Disks [#disks]

| Mount | Azure disk | Type | Used for |
|-------|-----------|------|----------|
| `/` | `disk-k3s01-os` | Standard SSD, 64 GB | Operating system |
| `/srv/fast` | `disk-k3s-fast` (LUN 0) | Premium SSD v2, 64 GB | Volumes of the `fast` storage class (databases) |
| `/srv/standard` | `disk-k3s-standard` (LUN 1) | Standard SSD, 128 GB | K3s data (`/srv/standard/k3s`), volumes of the `standard` storage class, local backup staging |

Ansible finds the data disks by Azure LUN, refuses to touch a disk that is
smaller than expected or holds an unexpected filesystem, formats them only when
blank and mounts them by UUID. Both disks have `prevent_destroy` in Terraform.

See [Add Storage](/docs/infrastructure/Guides/add-storage) for how volumes are carved out of these disks.

## What Ansible sets up [#what-ansible-sets-up]

The provisioning playbook (`ansible/playbooks/provision.yml`) applies these roles, in order:

| Role | What it does |
|------|--------------|
| `base` | Base packages, UTC timezone, `pnadmin` user and the `k3s-admin` group, kernel modules and sysctls for Kubernetes |
| `security` | SSH hardening (keys and Cloudflare Access certificates only), Debian security updates via `unattended-upgrades` (no automatic reboot), `nftables` host firewall |
| `storage` | Formats and mounts the data disks, creates `/srv/*/volumes` |
| `k3s` | Installs the pinned K3s binary (checked by SHA-256) and its configuration, waits for the node to be `Ready` |
| `logs` | Bounds `systemd-journald` log retention, removes `rsyslog`, and prunes old Pod logs |
| `backup` | Installs the encrypted backup scripts and their systemd timers (see [Backups](/docs/infrastructure/Guides/backups)) |
| `flux` | Installs the pinned Flux Operator and the `FluxInstance` that syncs `clusters/k3s` from the `main` branch |

After that, Flux takes over everything inside the cluster (see [Flux](/docs/infrastructure/getting-started/cloud-infrastructure/flux)).

### Notable K3s settings [#notable-k3s-settings]

- **Pod and Service CIDRs** are `10.52.0.0/16` and `10.53.0.0/16`. The K3s
  default `10.43.0.0/16` would collide with the Azure VNet.
- **ServiceLB** and the bundled **local-storage** are disabled. Storage comes from
  the local-path provisioner managed by Flux.
- The bundled **Traefik** stays as the ingress controller, but Flux turns its
  Service into `ClusterIP`: only `cloudflared` reaches it.
- **Secrets encryption** at rest is enabled.
- The API server signs service-account tokens for a public OIDC issuer
  (`pnk3soidc` storage account). Azure trusts that issuer, which is how External
  Secrets reads Key Vault without any stored credential.

### Security guardrails [#security-guardrails]

- The NSG denies all inbound traffic except WireGuard (`UDP 48726`), which the
  CNI portmap plugin DNATs to the `wg-portal` Pod before the `nftables` input
  hook. The host firewall drops everything else except the node itself, cluster
  traffic, and SSH from private ranges (WARP sessions arrive from the
  `cloudflared` pods).
- Pods cannot reach the Azure Instance Metadata Service (`169.254.169.254`), so
  they can't borrow the VM's managed identities.
- An admission policy rejects pods using `hostNetwork`, `hostPID` or `hostIPC`
  outside `kube-system`, and another one forbids pods from running as the
  `keyvault-reader` service account.

## Running the playbooks [#running-the-playbooks]

<Callout type="warning">

You rarely need this: day-to-day changes go through Flux. Run Ansible when you
change something under `ansible/` (e.g. a K3s upgrade or a new backup target).
Only the IT Lead group has access to the node (contact
the [IT team](/docs/intro#contacts) if you need a playbook run).

</Callout>

The playbooks run from your machine against `10.43.1.4` over SSH, so connect
[WARP](/docs/infrastructure/getting-started/setup#cloudflare-warp--ssh) first.

```sh
cd ansible
ansible-galaxy collection install -r requirements.yml
./scripts/provision-and-verify.sh
```

The script is the only supported way to apply changes. It runs the playbook in
check mode, then applies it twice and fails if the second run still changes
something (the playbook must be idempotent). Finally it runs
`playbooks/verify.yml`, which checks the disks, the K3s version, the firewall,
the SSH configuration, that Flux is ready, that pods can't reach Azure IMDS, and
it takes and validates a fresh backup. Logs are saved in `ansible/artifacts/`
(ignored by Git).

To run from inside the VM (for example through Azure Run Command), put a reviewed
checkout on the VM and run:

```sh
./scripts/provision-and-verify.sh inventories/local/hosts.yml
```

<Callout type="danger">

Never copy a private SSH key or a secret value into the repository or into Azure
Run Command parameters.

</Callout>

### CI [#ci]

The **Ansible** workflow in polinetwork-cd runs on every pull request and push
to `main` that touches `ansible/`, `clusters/k3s/`, `infrastructure/`, `apps/`
or `tests/`. It runs `shellcheck` on the operator scripts and the rendered
control-plane backup script, checks playbook syntax, runs `kustomize build` on
`clusters/k3s`, the platform Kustomizations (`security`, `storage`, `traefik`,
`defguard`, `wg-portal`), and every folder under `apps/`, and runs the manifest
tests in `tests/`. It does **not** touch the VM.

### Upgrading K3s [#upgrading-k3s]

1. Pick a release from [K3s releases](https://github.com/k3s-io/k3s/releases) and
   download its `k3s-arm64` binary checksum.
2. Update `k3s_version`, `k3s_release_url` and `k3s_sha256` in `ansible/vars/main.yml`.
3. Open a PR, merge it, then run `./scripts/provision-and-verify.sh`. K3s restarts
   with the new binary; workloads come back on their own.

The Flux Operator is upgraded the same way (`flux_operator_*` and
`flux_distribution_version`).

<Callout type="caution" title="Rebuilding the node">

The workload identity trust relies on the cluster's service-account signing key,
whose public part is committed in Terraform
(`environments/k3s/k3s-service-account-jwks.json`). If the node is rebuilt from
scratch without restoring the control-plane backup, the key changes and that file
must be updated, otherwise External Secrets can't read Key Vault.

</Callout>
