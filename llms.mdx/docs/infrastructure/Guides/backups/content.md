# Backups (/docs/infrastructure/Guides/backups)

## Overview [#overview]

Two systemd timers on the node, installed by Ansible (`ansible/roles/backup`), back up the cluster:

| Backup | When (UTC) | Contents |
|--------|------------|----------|
| **Applications** (`k3s-application-backup`) | Every 6 hours (00:45, 06:45, 12:45, 18:45) | PostgreSQL (`pg_dumpall`, all databases and roles, including Vaultwarden's vault and `wg-portal` state), Redis (`redis` and `bot-ts` RDB snapshots), InfluxDB (`influx backup`), Grafana (SQLite database and files), Vaultwarden (signing key, attachments, Sends), and Defguard Edge/Gateway volumes (archived while disabled) |
| **Control plane** (`k3s-control-plane-backup`) | Daily at 02:15 | The K3s datastore (`state.db`), the K3s server token and `config.yaml` |

Each run:

1. takes consistent online copies (no app is stopped);
2. packs them in a `.tar.gz` with a `SHA256SUMS` file and encrypts it with
   [age](https://age-encryption.org/);
3. uploads it to the private `backups` container of the `polinetworkbackups`
   storage account, using the `id-k3s-backup` managed identity;
4. publishes its success time to Prometheus.

<Callout type="important" title="Encryption">

The node only has the age **public** key. The private key (the "identity") is the
secret `backup-age-identity` in the `kv-pn-infra` Key Vault, and it must never be
copied to the node. Without it, the backups can't be read.

</Callout>

## Retention [#retention]

| Where | Path | Kept for |
|-------|------|----------|
| Node | `/srv/standard/backups/k3s-applications/`, `/srv/standard/backups/k3s-control-plane/` | 7 days |
| Blob Storage | `backups/k3s-applications/k3s01/`, `backups/k3s-control-plane/k3s01/` | 90 days, immutable for the first 30 |

The storage account only accepts traffic from the K3s subnet, so download backups from the node.

## Monitoring [#monitoring]

The `BackupStale` alert fires on Telegram when there has been no successful
application backup for 7 hours or no control-plane backup for 26 hours.
`BackupMetricsMissing` fires if the metrics disappear altogether. To be added to the
alert chat, ask the [IT team](/docs/intro#contacts).

From the node:

```sh
# Next and last runs
systemctl list-timers 'k3s-*-backup.timer'

# Logs of the last run
sudo journalctl -u k3s-application-backup.service -n 50

# Run a backup now
sudo systemctl start k3s-application-backup.service
```

## Adding a new app [#adding-a-new-app]

Volumes are not backed up automatically. If you add an app with data worth keeping
(see [Add Storage](/docs/infrastructure/Guides/add-storage)), add it to
`ansible/roles/backup/templates/k3s-application-backup.sh.j2` in polinetwork-cd, using
the right tool for the data:

- a database: its own dump/backup command, through `kubectl exec` (like PostgreSQL and InfluxDB);
- an SQLite file: the `sqlite_backup` helper, which takes a consistent copy and archives
  the other files in the volume;
- Redis: the `redis_snapshot` helper.

Then run the playbook (see [K3s Node](/docs/infrastructure/getting-started/cloud-infrastructure/k3s-node#running-the-playbooks)):
`verify.yml` takes a fresh backup and checks it.

## Restoring [#restoring]

<Callout type="danger">

Restoring overwrites live data. Agree on it with the [Direttivo](/docs/intro#contacts) first, and take a
fresh backup right before (`sudo systemctl start k3s-application-backup.service`)
so you can go back.

</Callout>

### 1. Get the archive [#1-get-the-archive]

The last 7 days are on the node, in `/srv/standard/backups/k3s-applications/`,
readable only by root. Copy the one you need to your home:

```sh
sudo cp /srv/standard/backups/k3s-applications/<archive>.tar.gz.age ~
sudo chown pnadmin ~/<archive>.tar.gz.age
```

For older backups, list and download them from Blob Storage on the node, with the
backup identity (its client ID is `backup_identity_client_id` in `ansible/vars/main.yml`):

```sh
TOKEN=$(curl -s -H Metadata:true \
  "http://169.254.169.254/metadata/identity/oauth2/token?api-version=2019-08-01&resource=https%3A%2F%2Fstorage.azure.com%2F&client_id=<backup-identity-client-id>" \
  | jq -r .access_token)

# List
curl -s -H "Authorization: Bearer $TOKEN" -H "x-ms-version: 2023-11-03" \
  "https://polinetworkbackups.blob.core.windows.net/backups?restype=container&comp=list&prefix=k3s-applications/k3s01/" \
  | grep -o '<Name>[^<]*</Name>'

# Download
curl -s -H "Authorization: Bearer $TOKEN" -H "x-ms-version: 2023-11-03" \
  -o ~/<archive>.tar.gz.age \
  "https://polinetworkbackups.blob.core.windows.net/backups/k3s-applications/k3s01/<archive>.tar.gz.age"
```

### 2. Decrypt it on your machine [#2-decrypt-it-on-your-machine]

Copy the encrypted archive to your machine and decrypt it there with
[age](https://github.com/FiloSottile/age#installation) and the identity from Key Vault:

```sh
scp pnadmin@10.43.1.4:<archive>.tar.gz.age .

# umask 077: the identity file is readable only by you
(umask 077; az keyvault secret show --vault-name kv-pn-infra --name backup-age-identity \
  --query value -o tsv > age-identity.txt)

mkdir restore
age --decrypt --identity age-identity.txt <archive>.tar.gz.age | tar -xz -C restore
(cd restore && sha256sum -c SHA256SUMS)

rm age-identity.txt
```

`restore/` now contains `postgres-dumpall.sql`, `redis.rdb`, `bot-ts-redis.rdb`,
`influxdb-backup.tar`, `grafana.db`, `grafana-files.tar`, `vaultwarden-files.tar`,
`defguard-edge-files.tar`, and `defguard-gateway-files.tar`.

<Callout type="important" title="Paired database and file restores">

Vaultwarden's vault lives in the PostgreSQL dump, while its volume holds the
token signing key, attachments, and Sends, so restoring Vaultwarden requires
**both** `postgres-dumpall.sql` and `vaultwarden-files.tar`. `wg-portal` keeps
its state in PostgreSQL as well. Defguard is currently disabled (replaced by
`wg-portal`): its Edge/Gateway volumes are still backed up, and you only need to
restore `defguard-edge-files.tar` and `defguard-gateway-files.tar` alongside the
PostgreSQL dump if Defguard is re-enabled.

</Callout>

<Callout type="caution">

These files hold personal data and credentials in clear text. Delete them as soon as
you're done.

</Callout>

### 3. Stop the apps [#3-stop-the-apps]

Stop every app that uses the data you are about to replace:

| Restoring | Kustomizations to suspend | Namespaces to scale down |
|-----------|---------------------------|--------------------------|
| Vaultwarden only | `vaultwarden` | `vaultwarden` |
| All of PostgreSQL | `auth`, `backend`, `regulations-collab`, `polinetcc`, `vaultwarden`, `infrastructure-wg-portal` | `auth`, `backend`, `polinetcc`, `vaultwarden`, `wg-portal` |

Suspend the Flux Kustomizations **before** scaling down: Flux reapplies the manifests at
least every 30 minutes, and would start the app again in the middle of the restore. Use
`kubectl` on the node rather than the Flux Web UI, whose login needs Auth and so PostgreSQL.
Without that `--field-manager`, Flux can undo the change.

```sh
# On the node. For more than one app, separate the names with spaces.
for app in <kustomizations>; do
  kubectl patch kustomization "$app" -n flux-system --type merge \
    --field-manager=flux-client-side-apply -p '{"spec":{"suspend":true}}'
done

for ns in <namespaces>; do
  kubectl scale deployment --all -n "$ns" --replicas=0
done
```

Before restoring PostgreSQL, check that nothing is still connected to the databases you
are replacing. PostgreSQL refuses to drop a database that is in use. This must list none
of them:

```sh
kubectl exec -n postgres deploy/postgres -- sh -c 'psql --username="$POSTGRES_USER" --dbname=postgres \
  -c "SELECT datname, usename, client_addr FROM pg_stat_activity WHERE datname IS NOT NULL AND pid <> pg_backend_pid()"'
```

### 4. Restore the data [#4-restore-the-data]

If a restore is interrupted, keep the apps stopped and either start it again or go back
to the backup you took right before. For Vaultwarden, always do both halves, the
database and the volume.

#### One PostgreSQL database [#one-postgresql-database]

`postgres-dumpall.sql` holds every database, so restoring all of it to recover one app
also rolls back the others. Load the dump into a temporary PostgreSQL on your machine
(same version as `apps/postgres/deployment.yaml`), capturing stderr so you can inspect
any errors before exporting:

```sh
docker run -d --name pg-restore -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17.4
until docker exec pg-restore pg_isready -q -h 127.0.0.1; do sleep 1; done

docker exec -i pg-restore psql -q -U postgres -d postgres \
  < restore/postgres-dumpall.sql 2> restore/staging-errors.log

cat restore/staging-errors.log
```

<Callout type="caution">

`psql` carries on after SQL errors and still exits with `0` (and `-v ON_ERROR_STOP=1`
alone would abort on the expected bootstrap-role errors). Review
`restore/staging-errors.log` before running `pg_dump` or deleting the temporary
container, and proceed only after accounting for every error: only the expected
bootstrap-role errors (such as `current user cannot be dropped` and
`role "postgres" already exists`) are acceptable. Otherwise `pg_dump` can archive an
incomplete database and `pg_restore --exit-on-error` will not catch the missing data.
If you find unexpected errors and stop, remove the temporary container
(`docker rm -f -v pg-restore`) before retrying so the next attempt starts cleanly.

</Callout>

Once you have verified the staging log, export the target database. The temporary
container, with the volume holding the copied data, is removed only if the export succeeds:

```sh
docker exec pg-restore pg_dump -U postgres --format=custom <database> > restore/<database>.dump \
  && docker rm -f -v pg-restore
```

If `pg_dump` fails, for example because the disk is full, the dump is incomplete: don't
restore it. Fix the problem and run the export again.

Then replace only that database. This stops at the first error, without touching the live
data if the database is still in use:

```sh
ssh pnadmin@10.43.1.4 \
  "k3s kubectl exec -i -n postgres deploy/postgres -- sh -c 'pg_restore --username=\"\$POSTGRES_USER\" --dbname=postgres --clean --if-exists --create --exit-on-error'" \
  < restore/<database>.dump
```

#### All of PostgreSQL [#all-of-postgresql]

The dump drops and recreates every database (`--clean --if-exists`):

```sh
ssh pnadmin@10.43.1.4 \
  "k3s kubectl exec -i -n postgres deploy/postgres -- sh -c 'psql --username=\"\$POSTGRES_USER\" --dbname=postgres'" \
  < restore/postgres-dumpall.sql 2> restore/errors.log

cat restore/errors.log
```

<Callout type="caution">

`psql` carries on after an error and still exits with `0`, so read the errors. Only two
are expected, about the admin user running the restore: `current user cannot be dropped`
and `role "..." already exists`. Anything else, such as `database "..." is being accessed
by other users`, means that a database was not restored, or was mixed with the live data:
stop what is still connected and run it again.

</Callout>

#### Volumes and other services [#volumes-and-other-services]

With the app stopped, put the files back in its volume under
`/srv/<fast|standard>/volumes/<namespace>/<pvc>/`, keeping their owner. Follow the
upstream docs for
[Redis](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/) and
[InfluxDB](https://docs.influxdata.com/influxdb/v2/admin/backup-restore/restore/), whose
restore needs the server running.

### 5. Start the apps again [#5-start-the-apps-again]

If you restored all of PostgreSQL, start `auth` first and wait until it is ready: the
other apps sign people in through it. Skip this if you only restored Vaultwarden.

```sh
kubectl scale deployment/auth -n auth --replicas=1
kubectl rollout status deployment/auth -n auth --timeout=5m
```

Then scale the other apps back up, check that they work with the restored data, and
resume Flux:

```sh
for ns in <namespaces>; do
  kubectl scale deployment --all -n "$ns" --replicas=1
done

for app in <kustomizations>; do
  kubectl patch kustomization "$app" -n flux-system --type merge \
    --field-manager=flux-client-side-apply -p '{"spec":{"suspend":false}}'
done
```

### Control plane [#control-plane]

The control-plane backup is only needed to rebuild the node from scratch: it restores
the K3s datastore, including the service-account signing key that Azure workload
identity trusts.
