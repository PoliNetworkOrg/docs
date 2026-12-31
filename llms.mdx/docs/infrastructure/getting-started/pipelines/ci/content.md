# CI (/docs/infrastructure/getting-started/pipelines/ci)

## Continuous Integration [#continuous-integration]

The first step of our CI processes is the GitHub Actions workflow in each repository. For example, the [web](https://github.com/PoliNetworkOrg/web/tree/main/.github/workflows) repository has:

- `test.yml`, which builds, typechecks, lints with Biome, and runs tests on pushes to `main` and pull requests;
- `docker.yml`, which on every push to `main` builds the Docker image for `amd64` and `arm64` and publishes it to GHCR as `ghcr.io/polinetworkorg/web:latest`.

Our K3s node is ARM64, so the `arm64` build is required. Keep publishing a
multi-arch `latest` manifest when you set up a new repository.

The [polinetwork-cd](https://github.com/polinetworkorg/polinetwork-cd) repository has its own CI too: the **Ansible** workflow runs `shellcheck`, checks playbook syntax, builds the `clusters/k3s`, platform, and `apps/*/` Flux paths with `kustomize`, and runs manifest tests on each pull request. See [K3s Node](/docs/infrastructure/getting-started/cloud-infrastructure/k3s-node#ci).
