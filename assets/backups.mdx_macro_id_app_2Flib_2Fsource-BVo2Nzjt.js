import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`Backups`,description:`How encrypted K3s and application backups run, how to add new apps, and how to restore data.`},e=`## Overview [#overview]

Two systemd timers on the node, installed by Ansible (\`ansible/roles/backup\`), back up the cluster:

| Backup | When (UTC) | Contents |
|--------|------------|----------|
| **Applications** (\`k3s-application-backup\`) | Every 6 hours (00:45, 06:45, 12:45, 18:45) | PostgreSQL (\`pg_dumpall\`, all databases and roles, including Vaultwarden's vault and \`wg-portal\` state), Redis (\`redis\` and \`bot-ts\` RDB snapshots), InfluxDB (\`influx backup\`), Grafana (SQLite database and files), Vaultwarden (signing key, attachments, Sends), and Defguard Edge/Gateway volumes (archived while disabled) |
| **Control plane** (\`k3s-control-plane-backup\`) | Daily at 02:15 | The K3s datastore (\`state.db\`), the K3s server token and \`config.yaml\` |

Each run:

1. takes consistent online copies (no app is stopped);
2. packs them in a \`.tar.gz\` with a \`SHA256SUMS\` file and encrypts it with
   [age](https://age-encryption.org/);
3. uploads it to the private \`backups\` container of the \`polinetworkbackups\`
   storage account, using the \`id-k3s-backup\` managed identity;
4. publishes its success time to Prometheus.

<Callout type="important" title="Encryption">

The node only has the age **public** key. The private key (the "identity") is the
secret \`backup-age-identity\` in the \`kv-pn-infra\` Key Vault, and it must never be
copied to the node. Without it, the backups can't be read.

</Callout>

## Retention [#retention]

| Where | Path | Kept for |
|-------|------|----------|
| Node | \`/srv/standard/backups/k3s-applications/\`, \`/srv/standard/backups/k3s-control-plane/\` | 7 days |
| Blob Storage | \`backups/k3s-applications/k3s01/\`, \`backups/k3s-control-plane/k3s01/\` | 90 days, immutable for the first 30 |

The storage account only accepts traffic from the K3s subnet, so download backups from the node.

## Monitoring [#monitoring]

The \`BackupStale\` alert fires on Telegram when there has been no successful
application backup for 7 hours or no control-plane backup for 26 hours.
\`BackupMetricsMissing\` fires if the metrics disappear altogether. To be added to the
alert chat, ask the [IT team](/docs/intro#contacts).

From the node:

\`\`\`sh
# Next and last runs
systemctl list-timers 'k3s-*-backup.timer'

# Logs of the last run
sudo journalctl -u k3s-application-backup.service -n 50

# Run a backup now
sudo systemctl start k3s-application-backup.service
\`\`\`

## Adding a new app [#adding-a-new-app]

Volumes are not backed up automatically. If you add an app with data worth keeping
(see [Add Storage](/docs/infrastructure/Guides/add-storage)), add it to
\`ansible/roles/backup/templates/k3s-application-backup.sh.j2\` in polinetwork-cd, using
the right tool for the data:

- a database: its own dump/backup command, through \`kubectl exec\` (like PostgreSQL and InfluxDB);
- an SQLite file: the \`sqlite_backup\` helper, which takes a consistent copy and archives
  the other files in the volume;
- Redis: the \`redis_snapshot\` helper.

Then run the playbook (see [K3s Node](/docs/infrastructure/getting-started/cloud-infrastructure/k3s-node#running-the-playbooks)):
\`verify.yml\` takes a fresh backup and checks it.

## Restoring [#restoring]

<Callout type="danger">

Restoring overwrites live data. Agree on it with the [Direttivo](/docs/intro#contacts) first, and take a
fresh backup right before (\`sudo systemctl start k3s-application-backup.service\`)
so you can go back.

</Callout>

### 1. Get the archive [#1-get-the-archive]

The last 7 days are on the node, in \`/srv/standard/backups/k3s-applications/\`,
readable only by root. Copy the one you need to your home:

\`\`\`sh
sudo cp /srv/standard/backups/k3s-applications/<archive>.tar.gz.age ~
sudo chown pnadmin ~/<archive>.tar.gz.age
\`\`\`

For older backups, list and download them from Blob Storage on the node, with the
backup identity (its client ID is \`backup_identity_client_id\` in \`ansible/vars/main.yml\`):

\`\`\`sh
TOKEN=$(curl -s -H Metadata:true \\
  "http://169.254.169.254/metadata/identity/oauth2/token?api-version=2019-08-01&resource=https%3A%2F%2Fstorage.azure.com%2F&client_id=<backup-identity-client-id>" \\
  | jq -r .access_token)

# List
curl -s -H "Authorization: Bearer $TOKEN" -H "x-ms-version: 2023-11-03" \\
  "https://polinetworkbackups.blob.core.windows.net/backups?restype=container&comp=list&prefix=k3s-applications/k3s01/" \\
  | grep -o '<Name>[^<]*</Name>'

# Download
curl -s -H "Authorization: Bearer $TOKEN" -H "x-ms-version: 2023-11-03" \\
  -o ~/<archive>.tar.gz.age \\
  "https://polinetworkbackups.blob.core.windows.net/backups/k3s-applications/k3s01/<archive>.tar.gz.age"
\`\`\`

### 2. Decrypt it on your machine [#2-decrypt-it-on-your-machine]

Copy the encrypted archive to your machine and decrypt it there with
[age](https://github.com/FiloSottile/age#installation) and the identity from Key Vault:

\`\`\`sh
scp pnadmin@10.43.1.4:<archive>.tar.gz.age .

# umask 077: the identity file is readable only by you
(umask 077; az keyvault secret show --vault-name kv-pn-infra --name backup-age-identity \\
  --query value -o tsv > age-identity.txt)

mkdir restore
age --decrypt --identity age-identity.txt <archive>.tar.gz.age | tar -xz -C restore
(cd restore && sha256sum -c SHA256SUMS)

rm age-identity.txt
\`\`\`

\`restore/\` now contains \`postgres-dumpall.sql\`, \`redis.rdb\`, \`bot-ts-redis.rdb\`,
\`influxdb-backup.tar\`, \`grafana.db\`, \`grafana-files.tar\`, \`vaultwarden-files.tar\`,
\`defguard-edge-files.tar\`, and \`defguard-gateway-files.tar\`.

<Callout type="important" title="Paired database and file restores">

Vaultwarden's vault lives in the PostgreSQL dump, while its volume holds the
token signing key, attachments, and Sends, so restoring Vaultwarden requires
**both** \`postgres-dumpall.sql\` and \`vaultwarden-files.tar\`. \`wg-portal\` keeps
its state in PostgreSQL as well. Defguard is currently disabled (replaced by
\`wg-portal\`): its Edge/Gateway volumes are still backed up, and you only need to
restore \`defguard-edge-files.tar\` and \`defguard-gateway-files.tar\` alongside the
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
| Vaultwarden only | \`vaultwarden\` | \`vaultwarden\` |
| All of PostgreSQL | \`auth\`, \`backend\`, \`regulations-collab\`, \`polinetcc\`, \`vaultwarden\`, \`infrastructure-wg-portal\` | \`auth\`, \`backend\`, \`polinetcc\`, \`vaultwarden\`, \`wg-portal\` |

Suspend the Flux Kustomizations **before** scaling down: Flux reapplies the manifests at
least every 30 minutes, and would start the app again in the middle of the restore. Use
\`kubectl\` on the node rather than the Flux Web UI, whose login needs Auth and so PostgreSQL.
Without that \`--field-manager\`, Flux can undo the change.

\`\`\`sh
# On the node. For more than one app, separate the names with spaces.
for app in <kustomizations>; do
  kubectl patch kustomization "$app" -n flux-system --type merge \\
    --field-manager=flux-client-side-apply -p '{"spec":{"suspend":true}}'
done

for ns in <namespaces>; do
  kubectl scale deployment --all -n "$ns" --replicas=0
done
\`\`\`

Before restoring PostgreSQL, check that nothing is still connected to the databases you
are replacing. PostgreSQL refuses to drop a database that is in use. This must list none
of them:

\`\`\`sh
kubectl exec -n postgres deploy/postgres -- sh -c 'psql --username="$POSTGRES_USER" --dbname=postgres \\
  -c "SELECT datname, usename, client_addr FROM pg_stat_activity WHERE datname IS NOT NULL AND pid <> pg_backend_pid()"'
\`\`\`

### 4. Restore the data [#4-restore-the-data]

If a restore is interrupted, keep the apps stopped and either start it again or go back
to the backup you took right before. For Vaultwarden, always do both halves, the
database and the volume.

#### One PostgreSQL database [#one-postgresql-database]

\`postgres-dumpall.sql\` holds every database, so restoring all of it to recover one app
also rolls back the others. Load the dump into a temporary PostgreSQL on your machine
(same version as \`apps/postgres/deployment.yaml\`), capturing stderr so you can inspect
any errors before exporting:

\`\`\`sh
docker run -d --name pg-restore -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17.4
until docker exec pg-restore pg_isready -q -h 127.0.0.1; do sleep 1; done

docker exec -i pg-restore psql -q -U postgres -d postgres \\
  < restore/postgres-dumpall.sql 2> restore/staging-errors.log

cat restore/staging-errors.log
\`\`\`

<Callout type="caution">

\`psql\` carries on after SQL errors and still exits with \`0\` (and \`-v ON_ERROR_STOP=1\`
alone would abort on the expected bootstrap-role errors). Review
\`restore/staging-errors.log\` before running \`pg_dump\` or deleting the temporary
container, and proceed only after accounting for every error: only the expected
bootstrap-role errors (such as \`current user cannot be dropped\` and
\`role "postgres" already exists\`) are acceptable. Otherwise \`pg_dump\` can archive an
incomplete database and \`pg_restore --exit-on-error\` will not catch the missing data.
If you find unexpected errors and stop, remove the temporary container
(\`docker rm -f -v pg-restore\`) before retrying so the next attempt starts cleanly.

</Callout>

Once you have verified the staging log, export the target database. The temporary
container, with the volume holding the copied data, is removed only if the export succeeds:

\`\`\`sh
docker exec pg-restore pg_dump -U postgres --format=custom <database> > restore/<database>.dump \\
  && docker rm -f -v pg-restore
\`\`\`

If \`pg_dump\` fails, for example because the disk is full, the dump is incomplete: don't
restore it. Fix the problem and run the export again.

Then replace only that database. This stops at the first error, without touching the live
data if the database is still in use:

\`\`\`sh
ssh pnadmin@10.43.1.4 \\
  "k3s kubectl exec -i -n postgres deploy/postgres -- sh -c 'pg_restore --username=\\"\\$POSTGRES_USER\\" --dbname=postgres --clean --if-exists --create --exit-on-error'" \\
  < restore/<database>.dump
\`\`\`

#### All of PostgreSQL [#all-of-postgresql]

The dump drops and recreates every database (\`--clean --if-exists\`):

\`\`\`sh
ssh pnadmin@10.43.1.4 \\
  "k3s kubectl exec -i -n postgres deploy/postgres -- sh -c 'psql --username=\\"\\$POSTGRES_USER\\" --dbname=postgres'" \\
  < restore/postgres-dumpall.sql 2> restore/errors.log

cat restore/errors.log
\`\`\`

<Callout type="caution">

\`psql\` carries on after an error and still exits with \`0\`, so read the errors. Only two
are expected, about the admin user running the restore: \`current user cannot be dropped\`
and \`role "..." already exists\`. Anything else, such as \`database "..." is being accessed
by other users\`, means that a database was not restored, or was mixed with the live data:
stop what is still connected and run it again.

</Callout>

#### Volumes and other services [#volumes-and-other-services]

With the app stopped, put the files back in its volume under
\`/srv/<fast|standard>/volumes/<namespace>/<pvc>/\`, keeping their owner. Follow the
upstream docs for
[Redis](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/) and
[InfluxDB](https://docs.influxdata.com/influxdb/v2/admin/backup-restore/restore/), whose
restore needs the server running.

### 5. Start the apps again [#5-start-the-apps-again]

If you restored all of PostgreSQL, start \`auth\` first and wait until it is ready: the
other apps sign people in through it. Skip this if you only restored Vaultwarden.

\`\`\`sh
kubectl scale deployment/auth -n auth --replicas=1
kubectl rollout status deployment/auth -n auth --timeout=5m
\`\`\`

Then scale the other apps back up, check that they work with the restored data, and
resume Flux:

\`\`\`sh
for ns in <namespaces>; do
  kubectl scale deployment --all -n "$ns" --replicas=1
done

for app in <kustomizations>; do
  kubectl patch kustomization "$app" -n flux-system --type merge \\
    --field-manager=flux-client-side-apply -p '{"spec":{"suspend":false}}'
done
\`\`\`

### Control plane [#control-plane]

The control-plane backup is only needed to rebuild the node from scratch: it restores
the K3s datastore, including the service-account signing key that Azure workload
identity trusts.
`,a={contents:[{heading:`overview`,content:"Two systemd timers on the node, installed by Ansible (`ansible/roles/backup`), back up the cluster:"},{heading:`overview`,content:"| Backup                                      | When (UTC)                                 | Contents                                                                                                                                                                                                                                                                                                                         |\n| ------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |\n| **Applications** (`k3s-application-backup`) | Every 6 hours (00:45, 06:45, 12:45, 18:45) | PostgreSQL (`pg_dumpall`, all databases and roles, including Vaultwarden's vault and `wg-portal` state), Redis (`redis` and `bot-ts` RDB snapshots), InfluxDB (`influx backup`), Grafana (SQLite database and files), Vaultwarden (signing key, attachments, Sends), and Defguard Edge/Gateway volumes (archived while disabled) |",table:`table-0`},{heading:`overview`,content:"| Backup                                         | When (UTC)     | Contents                                                               |\n| ---------------------------------------------- | -------------- | ---------------------------------------------------------------------- |\n| **Control plane** (`k3s-control-plane-backup`) | Daily at 02:15 | The K3s datastore (`state.db`), the K3s server token and `config.yaml` |",table:`table-0`},{heading:`overview`,content:`Each run:`},{heading:`overview`,content:`takes consistent online copies (no app is stopped);`},{heading:`overview`,content:"packs them in a `.tar.gz` with a `SHA256SUMS` file and encrypts it with\nage;"},{heading:`overview`,content:"uploads it to the private `backups` container of the `polinetworkbackups`\nstorage account, using the `id-k3s-backup` managed identity;"},{heading:`overview`,content:`publishes its success time to Prometheus.`},{heading:`overview`,content:'The node only has the age **public** key. The private key (the "identity") is the\nsecret `backup-age-identity` in the `kv-pn-infra` Key Vault, and it must never be\ncopied to the node. Without it, the backups can\'t be read.'},{heading:`retention`,content:"| Where | Path                                                                                  | Kept for |\n| ----- | ------------------------------------------------------------------------------------- | -------- |\n| Node  | `/srv/standard/backups/k3s-applications/`, `/srv/standard/backups/k3s-control-plane/` | 7 days   |",table:`table-1`},{heading:`retention`,content:"| Where        | Path                                                                  | Kept for                            |\n| ------------ | --------------------------------------------------------------------- | ----------------------------------- |\n| Blob Storage | `backups/k3s-applications/k3s01/`, `backups/k3s-control-plane/k3s01/` | 90 days, immutable for the first 30 |",table:`table-1`},{heading:`retention`,content:`The storage account only accepts traffic from the K3s subnet, so download backups from the node.`},{heading:`monitoring`,content:"The `BackupStale` alert fires on Telegram when there has been no successful\napplication backup for 7 hours or no control-plane backup for 26 hours.\n`BackupMetricsMissing` fires if the metrics disappear altogether. To be added to the\nalert chat, ask the IT team."},{heading:`monitoring`,content:`From the node:`},{heading:`adding-a-new-app`,content:`Volumes are not backed up automatically. If you add an app with data worth keeping
(see Add Storage), add it to
\`ansible/roles/backup/templates/k3s-application-backup.sh.j2\` in polinetwork-cd, using
the right tool for the data:`},{heading:`adding-a-new-app`,content:"a database: its own dump/backup command, through `kubectl exec` (like PostgreSQL and InfluxDB);"},{heading:`adding-a-new-app`,content:"an SQLite file: the `sqlite_backup` helper, which takes a consistent copy and archives\nthe other files in the volume;"},{heading:`adding-a-new-app`,content:"Redis: the `redis_snapshot` helper."},{heading:`adding-a-new-app`,content:"Then run the playbook (see K3s Node):\n`verify.yml` takes a fresh backup and checks it."},{heading:`restoring`,content:`Restoring overwrites live data. Agree on it with the Direttivo first, and take a
fresh backup right before (\`sudo systemctl start k3s-application-backup.service\`)
so you can go back.`},{heading:`1-get-the-archive`,content:"The last 7 days are on the node, in `/srv/standard/backups/k3s-applications/`,\nreadable only by root. Copy the one you need to your home:"},{heading:`1-get-the-archive`,content:"For older backups, list and download them from Blob Storage on the node, with the\nbackup identity (its client ID is `backup_identity_client_id` in `ansible/vars/main.yml`):"},{heading:`2-decrypt-it-on-your-machine`,content:`Copy the encrypted archive to your machine and decrypt it there with
age and the identity from Key Vault:`},{heading:`2-decrypt-it-on-your-machine`,content:"`restore/` now contains `postgres-dumpall.sql`, `redis.rdb`, `bot-ts-redis.rdb`,\n`influxdb-backup.tar`, `grafana.db`, `grafana-files.tar`, `vaultwarden-files.tar`,\n`defguard-edge-files.tar`, and `defguard-gateway-files.tar`."},{heading:`2-decrypt-it-on-your-machine`,content:"Vaultwarden's vault lives in the PostgreSQL dump, while its volume holds the\ntoken signing key, attachments, and Sends, so restoring Vaultwarden requires\n**both** `postgres-dumpall.sql` and `vaultwarden-files.tar`. `wg-portal` keeps\nits state in PostgreSQL as well. Defguard is currently disabled (replaced by\n`wg-portal`): its Edge/Gateway volumes are still backed up, and you only need to\nrestore `defguard-edge-files.tar` and `defguard-gateway-files.tar` alongside the\nPostgreSQL dump if Defguard is re-enabled."},{heading:`2-decrypt-it-on-your-machine`,content:`These files hold personal data and credentials in clear text. Delete them as soon as
you're done.`},{heading:`3-stop-the-apps`,content:`Stop every app that uses the data you are about to replace:`},{heading:`3-stop-the-apps`,content:"| Restoring        | Kustomizations to suspend | Namespaces to scale down |\n| ---------------- | ------------------------- | ------------------------ |\n| Vaultwarden only | `vaultwarden`             | `vaultwarden`            |",table:`table-2`},{heading:`3-stop-the-apps`,content:"| Restoring         | Kustomizations to suspend                                                                       | Namespaces to scale down                                   |\n| ----------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |\n| All of PostgreSQL | `auth`, `backend`, `regulations-collab`, `polinetcc`, `vaultwarden`, `infrastructure-wg-portal` | `auth`, `backend`, `polinetcc`, `vaultwarden`, `wg-portal` |",table:`table-2`},{heading:`3-stop-the-apps`,content:"Suspend the Flux Kustomizations **before** scaling down: Flux reapplies the manifests at\nleast every 30 minutes, and would start the app again in the middle of the restore. Use\n`kubectl` on the node rather than the Flux Web UI, whose login needs Auth and so PostgreSQL.\nWithout that `--field-manager`, Flux can undo the change."},{heading:`3-stop-the-apps`,content:`Before restoring PostgreSQL, check that nothing is still connected to the databases you
are replacing. PostgreSQL refuses to drop a database that is in use. This must list none
of them:`},{heading:`4-restore-the-data`,content:`If a restore is interrupted, keep the apps stopped and either start it again or go back
to the backup you took right before. For Vaultwarden, always do both halves, the
database and the volume.`},{heading:`one-postgresql-database`,content:"`postgres-dumpall.sql` holds every database, so restoring all of it to recover one app\nalso rolls back the others. Load the dump into a temporary PostgreSQL on your machine\n(same version as `apps/postgres/deployment.yaml`), capturing stderr so you can inspect\nany errors before exporting:"},{heading:`one-postgresql-database`,content:'`psql` carries on after SQL errors and still exits with `0` (and `-v ON_ERROR_STOP=1`\nalone would abort on the expected bootstrap-role errors). Review\n`restore/staging-errors.log` before running `pg_dump` or deleting the temporary\ncontainer, and proceed only after accounting for every error: only the expected\nbootstrap-role errors (such as `current user cannot be dropped` and\n`role "postgres" already exists`) are acceptable. Otherwise `pg_dump` can archive an\nincomplete database and `pg_restore --exit-on-error` will not catch the missing data.\nIf you find unexpected errors and stop, remove the temporary container\n(`docker rm -f -v pg-restore`) before retrying so the next attempt starts cleanly.'},{heading:`one-postgresql-database`,content:`Once you have verified the staging log, export the target database. The temporary
container, with the volume holding the copied data, is removed only if the export succeeds:`},{heading:`one-postgresql-database`,content:"If `pg_dump` fails, for example because the disk is full, the dump is incomplete: don't\nrestore it. Fix the problem and run the export again."},{heading:`one-postgresql-database`,content:`Then replace only that database. This stops at the first error, without touching the live
data if the database is still in use:`},{heading:`all-of-postgresql`,content:"The dump drops and recreates every database (`--clean --if-exists`):"},{heading:`all-of-postgresql`,content:'`psql` carries on after an error and still exits with `0`, so read the errors. Only two\nare expected, about the admin user running the restore: `current user cannot be dropped`\nand `role "..." already exists`. Anything else, such as `database "..." is being accessed\nby other users`, means that a database was not restored, or was mixed with the live data:\nstop what is still connected and run it again.'},{heading:`volumes-and-other-services`,content:`With the app stopped, put the files back in its volume under
\`/srv/<fast|standard>/volumes/<namespace>/<pvc>/\`, keeping their owner. Follow the
upstream docs for
Redis and
InfluxDB, whose
restore needs the server running.`},{heading:`5-start-the-apps-again`,content:"If you restored all of PostgreSQL, start `auth` first and wait until it is ready: the\nother apps sign people in through it. Skip this if you only restored Vaultwarden."},{heading:`5-start-the-apps-again`,content:`Then scale the other apps back up, check that they work with the restored data, and
resume Flux:`},{heading:`control-plane`,content:`The control-plane backup is only needed to rebuild the node from scratch: it restores
the K3s datastore, including the service-account signing key that Azure workload
identity trusts.`}],headings:[{id:`overview`,content:`Overview`},{id:`retention`,content:`Retention`},{id:`monitoring`,content:`Monitoring`},{id:`adding-a-new-app`,content:`Adding a new app`},{id:`restoring`,content:`Restoring`},{id:`1-get-the-archive`,content:`1. Get the archive`},{id:`2-decrypt-it-on-your-machine`,content:`2. Decrypt it on your machine`},{id:`3-stop-the-apps`,content:`3. Stop the apps`},{id:`4-restore-the-data`,content:`4. Restore the data`},{id:`one-postgresql-database`,content:`One PostgreSQL database`},{id:`all-of-postgresql`,content:`All of PostgreSQL`},{id:`volumes-and-other-services`,content:`Volumes and other services`},{id:`5-start-the-apps-again`,content:`5. Start the apps again`},{id:`control-plane`,content:`Control plane`}]},o=[{depth:2,url:`#overview`,title:n.jsx(n.Fragment,{children:`Overview`})},{depth:2,url:`#retention`,title:n.jsx(n.Fragment,{children:`Retention`})},{depth:2,url:`#monitoring`,title:n.jsx(n.Fragment,{children:`Monitoring`})},{depth:2,url:`#adding-a-new-app`,title:n.jsx(n.Fragment,{children:`Adding a new app`})},{depth:2,url:`#restoring`,title:n.jsx(n.Fragment,{children:`Restoring`})},{depth:3,url:`#1-get-the-archive`,title:n.jsx(n.Fragment,{children:`1. Get the archive`})},{depth:3,url:`#2-decrypt-it-on-your-machine`,title:n.jsx(n.Fragment,{children:`2. Decrypt it on your machine`})},{depth:3,url:`#3-stop-the-apps`,title:n.jsx(n.Fragment,{children:`3. Stop the apps`})},{depth:3,url:`#4-restore-the-data`,title:n.jsx(n.Fragment,{children:`4. Restore the data`})},{depth:4,url:`#one-postgresql-database`,title:n.jsx(n.Fragment,{children:`One PostgreSQL database`})},{depth:4,url:`#all-of-postgresql`,title:n.jsx(n.Fragment,{children:`All of PostgreSQL`})},{depth:4,url:`#volumes-and-other-services`,title:n.jsx(n.Fragment,{children:`Volumes and other services`})},{depth:3,url:`#5-start-the-apps-again`,title:n.jsx(n.Fragment,{children:`5. Start the apps again`})},{depth:3,url:`#control-plane`,title:n.jsx(n.Fragment,{children:`Control plane`})}];function s(i){let t={a:`a`,code:`code`,h2:`h2`,h3:`h3`,h4:`h4`,li:`li`,ol:`ol`,p:`p`,pre:`pre`,span:`span`,strong:`strong`,table:`table`,tbody:`tbody`,td:`td`,th:`th`,thead:`thead`,tr:`tr`,ul:`ul`,...i.components},{Callout:r}=t;return r||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Callout`,!0),n.jsxs(n.Fragment,{children:[n.jsx(t.h2,{id:`overview`,children:`Overview`}),`
`,n.jsxs(t.p,{children:[`Two systemd timers on the node, installed by Ansible (`,n.jsx(t.code,{children:`ansible/roles/backup`}),`), back up the cluster:`]}),`
`,n.jsxs(t.table,{children:[n.jsx(t.thead,{children:n.jsxs(t.tr,{children:[n.jsx(t.th,{children:`Backup`}),n.jsx(t.th,{children:`When (UTC)`}),n.jsx(t.th,{children:`Contents`})]})}),n.jsxs(t.tbody,{children:[n.jsxs(t.tr,{children:[n.jsxs(t.td,{children:[n.jsx(t.strong,{children:`Applications`}),` (`,n.jsx(t.code,{children:`k3s-application-backup`}),`)`]}),n.jsx(t.td,{children:`Every 6 hours (00:45, 06:45, 12:45, 18:45)`}),n.jsxs(t.td,{children:[`PostgreSQL (`,n.jsx(t.code,{children:`pg_dumpall`}),`, all databases and roles, including Vaultwarden's vault and `,n.jsx(t.code,{children:`wg-portal`}),` state), Redis (`,n.jsx(t.code,{children:`redis`}),` and `,n.jsx(t.code,{children:`bot-ts`}),` RDB snapshots), InfluxDB (`,n.jsx(t.code,{children:`influx backup`}),`), Grafana (SQLite database and files), Vaultwarden (signing key, attachments, Sends), and Defguard Edge/Gateway volumes (archived while disabled)`]})]}),n.jsxs(t.tr,{children:[n.jsxs(t.td,{children:[n.jsx(t.strong,{children:`Control plane`}),` (`,n.jsx(t.code,{children:`k3s-control-plane-backup`}),`)`]}),n.jsx(t.td,{children:`Daily at 02:15`}),n.jsxs(t.td,{children:[`The K3s datastore (`,n.jsx(t.code,{children:`state.db`}),`), the K3s server token and `,n.jsx(t.code,{children:`config.yaml`})]})]})]})]}),`
`,n.jsx(t.p,{children:`Each run:`}),`
`,n.jsxs(t.ol,{children:[`
`,n.jsx(t.li,{children:`takes consistent online copies (no app is stopped);`}),`
`,n.jsxs(t.li,{children:[`packs them in a `,n.jsx(t.code,{children:`.tar.gz`}),` with a `,n.jsx(t.code,{children:`SHA256SUMS`}),` file and encrypts it with
`,n.jsx(t.a,{href:`https://age-encryption.org/`,children:`age`}),`;`]}),`
`,n.jsxs(t.li,{children:[`uploads it to the private `,n.jsx(t.code,{children:`backups`}),` container of the `,n.jsx(t.code,{children:`polinetworkbackups`}),`
storage account, using the `,n.jsx(t.code,{children:`id-k3s-backup`}),` managed identity;`]}),`
`,n.jsx(t.li,{children:`publishes its success time to Prometheus.`}),`
`]}),`
`,n.jsx(r,{type:`important`,title:`Encryption`,children:n.jsxs(t.p,{children:[`The node only has the age `,n.jsx(t.strong,{children:`public`}),` key. The private key (the "identity") is the
secret `,n.jsx(t.code,{children:`backup-age-identity`}),` in the `,n.jsx(t.code,{children:`kv-pn-infra`}),` Key Vault, and it must never be
copied to the node. Without it, the backups can't be read.`]})}),`
`,n.jsx(t.h2,{id:`retention`,children:`Retention`}),`
`,n.jsxs(t.table,{children:[n.jsx(t.thead,{children:n.jsxs(t.tr,{children:[n.jsx(t.th,{children:`Where`}),n.jsx(t.th,{children:`Path`}),n.jsx(t.th,{children:`Kept for`})]})}),n.jsxs(t.tbody,{children:[n.jsxs(t.tr,{children:[n.jsx(t.td,{children:`Node`}),n.jsxs(t.td,{children:[n.jsx(t.code,{children:`/srv/standard/backups/k3s-applications/`}),`, `,n.jsx(t.code,{children:`/srv/standard/backups/k3s-control-plane/`})]}),n.jsx(t.td,{children:`7 days`})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:`Blob Storage`}),n.jsxs(t.td,{children:[n.jsx(t.code,{children:`backups/k3s-applications/k3s01/`}),`, `,n.jsx(t.code,{children:`backups/k3s-control-plane/k3s01/`})]}),n.jsx(t.td,{children:`90 days, immutable for the first 30`})]})]})]}),`
`,n.jsx(t.p,{children:`The storage account only accepts traffic from the K3s subnet, so download backups from the node.`}),`
`,n.jsx(t.h2,{id:`monitoring`,children:`Monitoring`}),`
`,n.jsxs(t.p,{children:[`The `,n.jsx(t.code,{children:`BackupStale`}),` alert fires on Telegram when there has been no successful
application backup for 7 hours or no control-plane backup for 26 hours.
`,n.jsx(t.code,{children:`BackupMetricsMissing`}),` fires if the metrics disappear altogether. To be added to the
alert chat, ask the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`IT team`}),`.`]}),`
`,n.jsx(t.p,{children:`From the node:`}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# Next and last runs`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`systemctl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` list-timers`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` 'k3s-*-backup.timer'`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# Logs of the last run`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`sudo`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` journalctl`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -u`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` k3s-application-backup.service`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` 50`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# Run a backup now`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`sudo`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` systemctl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` start`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` k3s-application-backup.service`})]})]})})}),`
`,n.jsx(t.h2,{id:`adding-a-new-app`,children:`Adding a new app`}),`
`,n.jsxs(t.p,{children:[`Volumes are not backed up automatically. If you add an app with data worth keeping
(see `,n.jsx(t.a,{href:`/docs/infrastructure/Guides/add-storage`,children:`Add Storage`}),`), add it to
`,n.jsx(t.code,{children:`ansible/roles/backup/templates/k3s-application-backup.sh.j2`}),` in polinetwork-cd, using
the right tool for the data:`]}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsxs(t.li,{children:[`a database: its own dump/backup command, through `,n.jsx(t.code,{children:`kubectl exec`}),` (like PostgreSQL and InfluxDB);`]}),`
`,n.jsxs(t.li,{children:[`an SQLite file: the `,n.jsx(t.code,{children:`sqlite_backup`}),` helper, which takes a consistent copy and archives
the other files in the volume;`]}),`
`,n.jsxs(t.li,{children:[`Redis: the `,n.jsx(t.code,{children:`redis_snapshot`}),` helper.`]}),`
`]}),`
`,n.jsxs(t.p,{children:[`Then run the playbook (see `,n.jsx(t.a,{href:`/docs/infrastructure/getting-started/cloud-infrastructure/k3s-node#running-the-playbooks`,children:`K3s Node`}),`):
`,n.jsx(t.code,{children:`verify.yml`}),` takes a fresh backup and checks it.`]}),`
`,n.jsx(t.h2,{id:`restoring`,children:`Restoring`}),`
`,n.jsx(r,{type:`danger`,children:n.jsxs(t.p,{children:[`Restoring overwrites live data. Agree on it with the `,n.jsx(t.a,{href:`/docs/intro#contacts`,children:`Direttivo`}),` first, and take a
fresh backup right before (`,n.jsx(t.code,{children:`sudo systemctl start k3s-application-backup.service`}),`)
so you can go back.`]})}),`
`,n.jsx(t.h3,{id:`1-get-the-archive`,children:`1. Get the archive`}),`
`,n.jsxs(t.p,{children:[`The last 7 days are on the node, in `,n.jsx(t.code,{children:`/srv/standard/backups/k3s-applications/`}),`,
readable only by root. Copy the one you need to your home:`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`sudo`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` cp`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` /srv/standard/backups/k3s-applications/`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`archiv`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`.tar.gz.age`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` ~`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`sudo`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` chown`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pnadmin`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` ~/`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`archiv`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`.tar.gz.age`})]})]})})}),`
`,n.jsxs(t.p,{children:[`For older backups, list and download them from Blob Storage on the node, with the
backup identity (its client ID is `,n.jsx(t.code,{children:`backup_identity_client_id`}),` in `,n.jsx(t.code,{children:`ansible/vars/main.yml`}),`):`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`TOKEN`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`=`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`$(`}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`curl`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -s`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -H`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` Metadata:`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`true`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`  "http://169.254.169.254/metadata/identity/oauth2/token?api-version=2019-08-01&resource=https%3A%2F%2Fstorage.azure.com%2F&client_id=<backup-identity-client-id>"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`  |`}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:` jq`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -r`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` .access_token`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`)`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# List`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`curl`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -s`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -H`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "Authorization: Bearer `}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`$TOKEN`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -H`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "x-ms-version: 2023-11-03"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`  "https://polinetworkbackups.blob.core.windows.net/backups?restype=container&comp=list&prefix=k3s-applications/k3s01/"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`  |`}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:` grep`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -o`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` '<Name>[^<]*</Name>'`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# Download`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`curl`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -s`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -H`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "Authorization: Bearer `}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`$TOKEN`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -H`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "x-ms-version: 2023-11-03"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`  -o`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` ~/`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`archiv`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`.tar.gz.age`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`  "https://polinetworkbackups.blob.core.windows.net/backups/k3s-applications/k3s01/<archive>.tar.gz.age"`})})]})})}),`
`,n.jsx(t.h3,{id:`2-decrypt-it-on-your-machine`,children:`2. Decrypt it on your machine`}),`
`,n.jsxs(t.p,{children:[`Copy the encrypted archive to your machine and decrypt it there with
`,n.jsx(t.a,{href:`https://github.com/FiloSottile/age#installation`,children:`age`}),` and the identity from Key Vault:`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`scp`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pnadmin@10.43.1.4:`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`archiv`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`.tar.gz.age`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` .`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# umask 077: the identity file is readable only by you`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`(`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`umask`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` 077`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`; `}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`az`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` keyvault`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` secret`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` show`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --vault-name`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` kv-pn-infra`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --name`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` backup-age-identity`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`  --query`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` value`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -o`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` tsv`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` >`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` age-identity.txt`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`)`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`mkdir`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`age`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --decrypt`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --identity`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` age-identity.txt`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`archiv`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`.tar.gz.age`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` |`}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:` tar`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -xz`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -C`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`(`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`cd`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:` && `}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`sha256sum`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -c`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` SHA256SUMS`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`)`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`rm`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` age-identity.txt`})]})]})})}),`
`,n.jsxs(t.p,{children:[n.jsx(t.code,{children:`restore/`}),` now contains `,n.jsx(t.code,{children:`postgres-dumpall.sql`}),`, `,n.jsx(t.code,{children:`redis.rdb`}),`, `,n.jsx(t.code,{children:`bot-ts-redis.rdb`}),`,
`,n.jsx(t.code,{children:`influxdb-backup.tar`}),`, `,n.jsx(t.code,{children:`grafana.db`}),`, `,n.jsx(t.code,{children:`grafana-files.tar`}),`, `,n.jsx(t.code,{children:`vaultwarden-files.tar`}),`,
`,n.jsx(t.code,{children:`defguard-edge-files.tar`}),`, and `,n.jsx(t.code,{children:`defguard-gateway-files.tar`}),`.`]}),`
`,n.jsx(r,{type:`important`,title:`Paired database and file restores`,children:n.jsxs(t.p,{children:[`Vaultwarden's vault lives in the PostgreSQL dump, while its volume holds the
token signing key, attachments, and Sends, so restoring Vaultwarden requires
`,n.jsx(t.strong,{children:`both`}),` `,n.jsx(t.code,{children:`postgres-dumpall.sql`}),` and `,n.jsx(t.code,{children:`vaultwarden-files.tar`}),`. `,n.jsx(t.code,{children:`wg-portal`}),` keeps
its state in PostgreSQL as well. Defguard is currently disabled (replaced by
`,n.jsx(t.code,{children:`wg-portal`}),`): its Edge/Gateway volumes are still backed up, and you only need to
restore `,n.jsx(t.code,{children:`defguard-edge-files.tar`}),` and `,n.jsx(t.code,{children:`defguard-gateway-files.tar`}),` alongside the
PostgreSQL dump if Defguard is re-enabled.`]})}),`
`,n.jsx(r,{type:`caution`,children:n.jsx(t.p,{children:`These files hold personal data and credentials in clear text. Delete them as soon as
you're done.`})}),`
`,n.jsx(t.h3,{id:`3-stop-the-apps`,children:`3. Stop the apps`}),`
`,n.jsx(t.p,{children:`Stop every app that uses the data you are about to replace:`}),`
`,n.jsxs(t.table,{children:[n.jsx(t.thead,{children:n.jsxs(t.tr,{children:[n.jsx(t.th,{children:`Restoring`}),n.jsx(t.th,{children:`Kustomizations to suspend`}),n.jsx(t.th,{children:`Namespaces to scale down`})]})}),n.jsxs(t.tbody,{children:[n.jsxs(t.tr,{children:[n.jsx(t.td,{children:`Vaultwarden only`}),n.jsx(t.td,{children:n.jsx(t.code,{children:`vaultwarden`})}),n.jsx(t.td,{children:n.jsx(t.code,{children:`vaultwarden`})})]}),n.jsxs(t.tr,{children:[n.jsx(t.td,{children:`All of PostgreSQL`}),n.jsxs(t.td,{children:[n.jsx(t.code,{children:`auth`}),`, `,n.jsx(t.code,{children:`backend`}),`, `,n.jsx(t.code,{children:`regulations-collab`}),`, `,n.jsx(t.code,{children:`polinetcc`}),`, `,n.jsx(t.code,{children:`vaultwarden`}),`, `,n.jsx(t.code,{children:`infrastructure-wg-portal`})]}),n.jsxs(t.td,{children:[n.jsx(t.code,{children:`auth`}),`, `,n.jsx(t.code,{children:`backend`}),`, `,n.jsx(t.code,{children:`polinetcc`}),`, `,n.jsx(t.code,{children:`vaultwarden`}),`, `,n.jsx(t.code,{children:`wg-portal`})]})]})]})]}),`
`,n.jsxs(t.p,{children:[`Suspend the Flux Kustomizations `,n.jsx(t.strong,{children:`before`}),` scaling down: Flux reapplies the manifests at
least every 30 minutes, and would start the app again in the middle of the restore. Use
`,n.jsx(t.code,{children:`kubectl`}),` on the node rather than the Flux Web UI, whose login needs Auth and so PostgreSQL.
Without that `,n.jsx(t.code,{children:`--field-manager`}),`, Flux can undo the change.`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#6A737D`,"--shiki-dark":`#6A737D`},children:`# On the node. For more than one app, separate the names with spaces.`})}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`for`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:` app `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`in`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`kustomizations`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`; `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`do`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`  kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` patch`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` kustomization`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`$app`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` flux-system`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --type`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` merge`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`    --field-manager=flux-client-side-apply`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -p`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` '{"spec":{"suspend":true}}'`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`done`})}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`for`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:` ns `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`in`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`namespaces`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`; `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`do`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`  kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` scale`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` deployment`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --all`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`$ns`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --replicas=0`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`done`})})]})})}),`
`,n.jsx(t.p,{children:`Before restoring PostgreSQL, check that nothing is still connected to the databases you
are replacing. PostgreSQL refuses to drop a database that is in use. This must list none
of them:`}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` exec`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` postgres`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` deploy/postgres`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` sh`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -c`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` 'psql --username="$POSTGRES_USER" --dbname=postgres \\`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`  -c "SELECT datname, usename, client_addr FROM pg_stat_activity WHERE datname IS NOT NULL AND pid <> pg_backend_pid()"'`})})]})})}),`
`,n.jsx(t.h3,{id:`4-restore-the-data`,children:`4. Restore the data`}),`
`,n.jsx(t.p,{children:`If a restore is interrupted, keep the apps stopped and either start it again or go back
to the backup you took right before. For Vaultwarden, always do both halves, the
database and the volume.`}),`
`,n.jsx(t.h4,{id:`one-postgresql-database`,children:`One PostgreSQL database`}),`
`,n.jsxs(t.p,{children:[n.jsx(t.code,{children:`postgres-dumpall.sql`}),` holds every database, so restoring all of it to recover one app
also rolls back the others. Load the dump into a temporary PostgreSQL on your machine
(same version as `,n.jsx(t.code,{children:`apps/postgres/deployment.yaml`}),`), capturing stderr so you can inspect
any errors before exporting:`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`docker`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` run`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -d`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --name`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pg-restore`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -e`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` POSTGRES_HOST_AUTH_METHOD=trust`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` postgres:17.4`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`until`}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:` docker`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` exec`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pg-restore`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pg_isready`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -q`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -h`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` 127.0.0.1`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`; `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`do`}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:` sleep`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` 1`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`; `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`done`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`docker`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` exec`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -i`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pg-restore`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` psql`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -q`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -U`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` postgres`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -d`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` postgres`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`  <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore/postgres-dumpall.sql`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` 2>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore/staging-errors.log`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`cat`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore/staging-errors.log`})]})]})})}),`
`,n.jsx(r,{type:`caution`,children:n.jsxs(t.p,{children:[n.jsx(t.code,{children:`psql`}),` carries on after SQL errors and still exits with `,n.jsx(t.code,{children:`0`}),` (and `,n.jsx(t.code,{children:`-v ON_ERROR_STOP=1`}),`
alone would abort on the expected bootstrap-role errors). Review
`,n.jsx(t.code,{children:`restore/staging-errors.log`}),` before running `,n.jsx(t.code,{children:`pg_dump`}),` or deleting the temporary
container, and proceed only after accounting for every error: only the expected
bootstrap-role errors (such as `,n.jsx(t.code,{children:`current user cannot be dropped`}),` and
`,n.jsx(t.code,{children:`role "postgres" already exists`}),`) are acceptable. Otherwise `,n.jsx(t.code,{children:`pg_dump`}),` can archive an
incomplete database and `,n.jsx(t.code,{children:`pg_restore --exit-on-error`}),` will not catch the missing data.
If you find unexpected errors and stop, remove the temporary container
(`,n.jsx(t.code,{children:`docker rm -f -v pg-restore`}),`) before retrying so the next attempt starts cleanly.`]})}),`
`,n.jsx(t.p,{children:`Once you have verified the staging log, export the target database. The temporary
container, with the volume holding the copied data, is removed only if the export succeeds:`}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`docker`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` exec`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pg-restore`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pg_dump`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -U`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` postgres`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --format=custom`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`databas`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` >`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore/`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`databas`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`.dump`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`  && `}),n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`docker`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` rm`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -f`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -v`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pg-restore`})]})]})})}),`
`,n.jsxs(t.p,{children:[`If `,n.jsx(t.code,{children:`pg_dump`}),` fails, for example because the disk is full, the dump is incomplete: don't
restore it. Fix the problem and run the export again.`]}),`
`,n.jsx(t.p,{children:`Then replace only that database. This stops at the first error, without touching the live
data if the database is still in use:`}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`ssh`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pnadmin@10.43.1.4`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`  "k3s kubectl exec -i -n postgres deploy/postgres -- sh -c 'pg_restore --username=`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`\\"\\$`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`POSTGRES_USER`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`\\"`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` --dbname=postgres --clean --if-exists --create --exit-on-error'"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`  <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore/`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`<`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`databas`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`e`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`.dump`})]})]})})}),`
`,n.jsx(t.h4,{id:`all-of-postgresql`,children:`All of PostgreSQL`}),`
`,n.jsxs(t.p,{children:[`The dump drops and recreates every database (`,n.jsx(t.code,{children:`--clean --if-exists`}),`):`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`ssh`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` pnadmin@10.43.1.4`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`  "k3s kubectl exec -i -n postgres deploy/postgres -- sh -c 'psql --username=`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`\\"\\$`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`POSTGRES_USER`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`\\"`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` --dbname=postgres'"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`  <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore/postgres-dumpall.sql`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` 2>`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore/errors.log`})]}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`cat`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` restore/errors.log`})]})]})})}),`
`,n.jsx(r,{type:`caution`,children:n.jsxs(t.p,{children:[n.jsx(t.code,{children:`psql`}),` carries on after an error and still exits with `,n.jsx(t.code,{children:`0`}),`, so read the errors. Only two
are expected, about the admin user running the restore: `,n.jsx(t.code,{children:`current user cannot be dropped`}),`
and `,n.jsx(t.code,{children:`role "..." already exists`}),`. Anything else, such as `,n.jsx(t.code,{children:`database "..." is being accessed by other users`}),`, means that a database was not restored, or was mixed with the live data:
stop what is still connected and run it again.`]})}),`
`,n.jsx(t.h4,{id:`volumes-and-other-services`,children:`Volumes and other services`}),`
`,n.jsxs(t.p,{children:[`With the app stopped, put the files back in its volume under
`,n.jsx(t.code,{children:`/srv/<fast|standard>/volumes/<namespace>/<pvc>/`}),`, keeping their owner. Follow the
upstream docs for
`,n.jsx(t.a,{href:`https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/`,children:`Redis`}),` and
`,n.jsx(t.a,{href:`https://docs.influxdata.com/influxdb/v2/admin/backup-restore/restore/`,children:`InfluxDB`}),`, whose
restore needs the server running.`]}),`
`,n.jsx(t.h3,{id:`5-start-the-apps-again`,children:`5. Start the apps again`}),`
`,n.jsxs(t.p,{children:[`If you restored all of PostgreSQL, start `,n.jsx(t.code,{children:`auth`}),` first and wait until it is ready: the
other apps sign people in through it. Skip this if you only restored Vaultwarden.`]}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` scale`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` deployment/auth`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` auth`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --replicas=1`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` rollout`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` status`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` deployment/auth`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` auth`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --timeout=5m`})]})]})})}),`
`,n.jsx(t.p,{children:`Then scale the other apps back up, check that they work with the restored data, and
resume Flux:`}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="m 4,4 a 1,1 0 0 0 -0.7070312,0.2929687 1,1 0 0 0 0,1.4140625 L 8.5859375,11 3.2929688,16.292969 a 1,1 0 0 0 0,1.414062 1,1 0 0 0 1.4140624,0 l 5.9999998,-6 a 1.0001,1.0001 0 0 0 0,-1.414062 L 4.7070312,4.2929687 A 1,1 0 0 0 4,4 Z m 8,14 a 1,1 0 0 0 -1,1 1,1 0 0 0 1,1 h 8 a 1,1 0 0 0 1,-1 1,1 0 0 0 -1,-1 z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`for`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:` ns `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`in`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`namespaces`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`; `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`do`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`  kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` scale`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` deployment`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --all`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`$ns`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --replicas=1`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`done`})}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`for`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:` app `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`in`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:` <`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`kustomizations`}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`>`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`; `}),n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`do`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#6F42C1`,"--shiki-dark":`#B392F0`},children:`  kubectl`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` patch`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` kustomization`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` "`}),n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`$app`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:`"`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -n`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` flux-system`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` --type`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` merge`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` \\`})]}),`
`,n.jsxs(t.span,{className:`line`,children:[n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:`    --field-manager=flux-client-side-apply`}),n.jsx(t.span,{style:{"--shiki-light":`#005CC5`,"--shiki-dark":`#79B8FF`},children:` -p`}),n.jsx(t.span,{style:{"--shiki-light":`#032F62`,"--shiki-dark":`#9ECBFF`},children:` '{"spec":{"suspend":false}}'`})]}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#D73A49`,"--shiki-dark":`#F97583`},children:`done`})})]})})}),`
`,n.jsx(t.h3,{id:`control-plane`,children:`Control plane`}),`
`,n.jsx(t.p,{children:`The control-plane backup is only needed to rebuild the node from scratch: it restores
the K3s datastore, including the service-account signing key that Azure workload
identity trusts.`})]})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};