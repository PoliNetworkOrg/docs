# Add a New Secret (/docs/infrastructure/Guides/add-a-new-secret)

## Introduction [#introduction]

Secrets are used to configure deployments with **sensitive** data like database login, API keys, and so on.  
Secrets live in **Azure Key Vault** and never in Git. The
[External Secrets Operator](https://external-secrets.io/) (ESO), running in the
cluster, copies them into regular Kubernetes `Secret`s that your pods can use.

We have two Key Vaults, one per trust boundary:

| Key Vault | `ClusterSecretStore` | Contains | Namespaces allowed to read it |
|-----------|---------------------|----------|-------------------------------|
| `kv-pn-apps` | `kv-pn-apps` | Application secrets (DB passwords, API keys, OAuth clients, ...) | The app namespaces listed in the store |
| `kv-pn-infra` | `kv-pn-infra` | Platform secrets (tunnel token, Flux webhook token, backup key, ...) | `cloudflared`, `defguard`, `flux-system`, `wg-portal` |

ESO reads Key Vault through workload identity federation: no Azure password or
key is stored in the cluster.

<Callout type="tip">

Whenever there is `<something>` in the code or in a command, that's a parameter you need to set.

</Callout>

## Basics [#basics]

There are three required steps:

1. Add the secret into the Key Vault
2. Declare an `ExternalSecret` in the app folder
3. Use the Kubernetes secret in the pod

All the YAML lives in the app folder `apps/<namespace>/` of
[polinetwork-cd](https://github.com/polinetworkorg/polinetwork-cd).

### Add the secret into the Key Vault [#add-the-secret-into-the-key-vault]

See [this section](#add-or-update-a-secret).

<Callout type="important" title="Naming convention">

Prefix the Key Vault secret name with the app that owns it, e.g. `backend-encryption-key`.
Key Vault names allow only letters, digits and hyphens.

</Callout>

### Declare the `ExternalSecret` [#declare-the-externalsecret]

Check if the app folder already contains an `external-secret.yaml`. If it does,
just [add a new entry](#add-a-key-to-an-existing-externalsecret).

Otherwise create it:

```yaml title="apps/<namespace>/external-secret.yaml"
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: azure-kv                 # name of the ExternalSecret
spec:
  refreshInterval: 1h            # how often ESO re-reads Key Vault
  secretStoreRef:
    kind: ClusterSecretStore
    name: kv-pn-apps
  target:
    name: azure-kv               # name of the Kubernetes Secret ESO creates
    creationPolicy: Owner
    deletionPolicy: Retain       # keep the Secret if the Key Vault secret is deleted
  data:
    - secretKey: <k8s-key>       # key inside the Kubernetes Secret
      remoteRef:
        key: <kv-secret-name>    # secret name in Key Vault
```

and add it to the app's `kustomization.yaml`:

```yaml title="apps/<namespace>/kustomization.yaml"
resources:
  - namespace.yaml
  # [!code ++]
  - external-secret.yaml
  - deployment.yaml
```

There is no need to set the namespace in the `ExternalSecret`: Kustomize sets it
from the `namespace` field of `kustomization.yaml`.

<Callout type="info">

By convention, our apps call both the `ExternalSecret` and the resulting Secret
`azure-kv`, a name inherited from the AKS setup.

</Callout>

### Allow the namespace to use the store [#allow-the-namespace-to-use-the-store]

A `ClusterSecretStore` only serves the namespaces listed in its `conditions`.
If your app is new, add its namespace to the `kv-pn-apps` store:

```yaml title="infrastructure/secret-stores/cluster-secret-stores.yaml"
apiVersion: external-secrets.io/v1
kind: ClusterSecretStore
metadata:
  name: kv-pn-apps
spec:
  conditions:
    - namespaces:
        - auth
        - backend
        # [!code ++]
        - <namespace>
        ...
```

Skip this and the `ExternalSecret` stays `NotReady` with an error saying the
store doesn't allow the namespace.

<Callout type="danger">

Don't add app namespaces to `kv-pn-infra`. It holds the secrets that run the
platform itself.

</Callout>

### Add a key to an existing `ExternalSecret` [#add-a-key-to-an-existing-externalsecret]

Append an entry under `data`:

```yaml title="apps/<namespace>/external-secret.yaml"
  data:
    - secretKey: db-pass
      remoteRef:
        key: postgres-root-password
    # [!code ++:3]
    - secretKey: <k8s-key>
      remoteRef:
        key: <kv-secret-name>
```

## Use the secret in a pod [#use-the-secret-in-a-pod]

### As an environment variable [#as-an-environment-variable]

```yaml title="apps/<namespace>/deployment.yaml"
      containers:
        - name: <container-name>
          image: <image>
          # [!code ++:6]
          env:
            - name: EXAMPLE_SECRET          # env variable name
              valueFrom:
                secretKeyRef:
                  name: azure-kv            # Kubernetes Secret name (target.name)
                  key: <k8s-key>            # secretKey in the ExternalSecret
```

### As a file (deprecated) [#as-a-file-deprecated]

<Callout type="warning" title="Deprecated">

Use [environment variables](#as-an-environment-variable) instead. Mounting the
Secret as a volume was required by the old CSI driver; with ESO it's only extra
YAML, and no app does it anymore. Keep it for an app that can only read its
configuration from files.

</Callout>

```yaml title="apps/<namespace>/deployment.yaml"
    spec:
      containers:
        - name: <container-name>
          image: <image>
          # [!code ++:4]
          volumeMounts:
            - name: secrets
              mountPath: /mnt/secrets       # one file per key in this directory
              readOnly: true
      # [!code ++:4]
      volumes:
        - name: secrets
          secret:
            secretName: azure-kv
```

## Deploy and check [#deploy-and-check]

Open a PR into polinetwork-cd. Once it's merged, Flux applies it. Then, from the node:

```sh
# Ready=True and SecretSynced means ESO copied the secret
kubectl get externalsecret -n <namespace>

# The keys in the Kubernetes Secret (values are not printed)
kubectl describe secret azure-kv -n <namespace>
```

## Updating a secret value [#updating-a-secret-value]

ESO re-reads Key Vault every `refreshInterval` (1 hour). To pick up a new value
immediately, force a sync:

```sh
kubectl annotate externalsecret azure-kv -n <namespace> \
  force-sync="$(date +%s)" --overwrite
```

Environment variables are read only when a container starts, so restart the app:

```sh
kubectl rollout restart deployment/<deployment-name> -n <namespace>
```

(Secrets mounted as files are updated in place after a short delay, but the app
has to re-read them.)

## Key Vault management [#key-vault-management]

You need the Azure CLI, logged in with an account that has the
**Key Vault Secrets Officer** role on the vault. If you don't have it, contact the [IT team](/docs/intro#contacts)
to request access or have the
secret added for you.

### Add or update a secret [#add-or-update-a-secret]

You can add (or update) a secret with the following command:

```sh
az keyvault secret set --vault-name "kv-pn-apps" --name "<secret-name>" --value "<secret-value>"
```

<Callout type="tip">

If the secret value is too long or you don't want to copy/paste in terminal (and
leave it in your shell history) you can use a file instead.

1. Paste the secret value into a text file (no extension or ".txt" is valid) on a **single line**
2. Run the following command

   ```sh
   az keyvault secret set --vault-name "kv-pn-apps" --name "<secret-name>" --file "<filename>"
   ```

3. Delete the file


</Callout>

### Delete a secret [#delete-a-secret]

Remove it from every `ExternalSecret` first, otherwise the `ExternalSecret` turns
`NotReady`. Then delete it with:

```sh
az keyvault secret delete --vault-name "kv-pn-apps" --name "<secret-name>"
```

After the deletion, the secret remains in a `Recoverable State` for **90 days**.  
During this period the secret can be recovered with the following command:

```sh
az keyvault secret recover --vault-name "kv-pn-apps" --name "<secret-name>"
```

<Callout type="warning">

Both vaults have **purge protection** enabled: a deleted secret can't be purged
before its 90 days are over, and its name can't be reused in the meantime unless
you recover it.

</Callout>

<Callout type="note">

To **update/re-set** that secret, during the 90 days retention period, you must recover it first,
then run the command to update it

If you try to `set` a secret that has been deleted within the last 90 days without restoring it first, you get the following error:

```sh
# [!code error:6]
(Conflict) Secret <secret-name> is currently in a deleted but recoverable state, and its name cannot be reused; in this state, the secret can only be recovered or purged.
Code: Conflict
Message: Secret <secret-name> is currently in a deleted but recoverable state, and its name cannot be reused; in this state, the secret can only be recovered or purged.
Inner error: {
    "code": "ObjectIsDeletedButRecoverable"
}
```


</Callout>

## Example [#example]

A complete app that reads one secret, `my-app-api-key`, from `kv-pn-apps`:

```yaml title="apps/my-app/external-secret.yaml" lineNumbers
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: azure-kv
spec:
  refreshInterval: 1h
  secretStoreRef:
    kind: ClusterSecretStore
    name: kv-pn-apps
  target:
    name: azure-kv
    creationPolicy: Owner
    deletionPolicy: Retain
  data:
    - secretKey: api-key
      remoteRef:
        key: my-app-api-key
```

```yaml title="apps/my-app/deployment.yaml" lineNumbers
apiVersion: apps/v1
kind: Deployment
metadata:
  name: my-app
spec:
  replicas: 1
  selector:
    matchLabels:
      app: my-app
  template:
    metadata:
      labels:
        app: my-app
    spec:
      containers:
        - name: my-app
          image: ghcr.io/polinetworkorg/my-app:latest
          env:
            - name: API_KEY
              valueFrom:
                secretKeyRef:
                  name: azure-kv
                  key: api-key
          resources:
            requests:
              cpu: 10m
              memory: 64Mi
            limits:
              memory: 128Mi
```

```yaml title="apps/my-app/kustomization.yaml" lineNumbers
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

namespace: my-app

resources:
  - namespace.yaml
  - external-secret.yaml
  - deployment.yaml
```

Plus `my-app` in the `kv-pn-apps` store conditions, as shown [above](#allow-the-namespace-to-use-the-store).
