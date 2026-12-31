# Deployment

| | |
|---|---|
| Live site | https://soul-stealer.alandev.io.vn |
| Leaderboard | https://soul-stealer.alandev.io.vn/api/scores, on the same domain |
| Open world | [Bến Đèn](https://soul-stealer.alandev.io.vn/?world), by invitation. [Controls and recovery](mmorpg/operations.md) |
| Runs on | A k3s cluster with one node, in the namespace `indie-game-libraries`, which it shares with other games |
| Kept in step by | Argo CD, application `soul-stealer-rpg`, from the branch `deploy` of this repository |
| Images | `ghcr.io/nguyenbinhanltv/soul-stealer-rpg` |

## Deploy to the cluster

After a merge to `main` the [`image` workflow](../.github/workflows/image.yml) builds the web game with `VITE_WORLD=1`, the leaderboard and the world service. It checks the files and a scored run, starts the two world regions with disposable PostgreSQL, checks the invitation requirement and drains the service. The registry tags are `<commit id>`, `<commit id>-board` and `<commit id>-world`.

Once all three tags exist and the browser checks pass, `scripts/k3s.sh release` writes `deploy/k3s/app.yaml` with that commit id to the branch `deploy`. Argo CD applies that manifest.

Argo CD normally notices the branch within three minutes. The web and leaderboard pods overlap briefly. The world uses `Recreate` to release its PostgreSQL lock before its successor starts. Players may see the reconnecting notice while the world restarts.

A commit that only changes documents does not need a new version. Put `[skip ci]` in its message, and the workflow does not run.

Do not change the game with `kubectl`. Argo CD puts back whatever the branch says.

### Character data and invitations

The ingress sends only `/world/` to `soul-stealer-rpg-world`. Keep `/metrics` and `/readyz` on the internal service. The original game and `/api/` still use the web pod and leaderboard volume. The current world runs a single gateway with two region processes, with an initial invitation limit of four players per region and `WORLD_ARENA_LIMIT=4` matches at once. These are trial settings. [Load measurements](mmorpg/playtest.md) have not established safe capacity.

The manifest provisions a dedicated single-instance PostgreSQL 18 cluster on 5 GiB of Longhorn storage. The operator supplies the [application connection URI](https://cloudnative-pg.io/docs/1.31/applications/) and the [server CA](https://cloudnative-pg.io/docs/1.31/ssl_connections/). The world pod mounts only the public CA certificate and verifies the server name. No database credentials or invitation code belong in Git. The gateway holds game state, so this build has no Redis dependency.

The cluster and leaderboard claim are protected from Argo CD pruning. Rolling back to the previous two-image release removes world access but keeps the database. This single-node setup has no off-host backup of the database: the owner decided on 30 December 2026 that none is needed, so losing the node loses the characters and accounts for good. Until then a backup and a tested restore were a condition for a wider launch. Keep the database when rotating invitations. Replace only the invitation Secret through the cluster's secret management process, then restart the world from Argo CD. Existing characters retain their sessions.

### Sign-in with Google

The manifest names Google as the provider and reads the client from the Secret `soul-stealer-rpg-world-google`, which is optional. Without it the sign-in stays hidden and guests play as before. The owner makes the client in the Google console and stores it with one command. [Steps, limits and what deletion keeps](mmorpg/operations.md#google).

```sh
bash scripts/k3s.sh google <client file>   # checks the file, stores the Secret, restarts the world
bash scripts/k3s.sh google --off           # hides the sign-in again
```

The client file holds a secret. Never put it in this repository.

### Receipts for the Tower

What a run in the Tower is worth in the open world is signed by the leaderboard and checked by the world. Each reads its half of an Ed25519 key from a Secret of its own, `soul-stealer-rpg-receipt` and `soul-stealer-rpg-world-receipts`. Both are optional, and without them nobody signs or believes anything. The feature that uses them, `tower`, is open since 31 December 2026; before that it was off. [Keys, a leak, the order of opening and the way back](mmorpg/operations.md#thap).

```sh
bash scripts/k3s.sh receipts new      # makes the key, or changes it; what the one before has signed still counts
bash scripts/k3s.sh receipts leaked   # changes it, and the one before counts for nothing
bash scripts/k3s.sh receipts off      # no more receipts
```

The command makes the key on this computer, sends it to the cluster and keeps no copy. Each of the three restarts the world and the game.

### From this computer

```sh
bash scripts/k3s.sh deploy      # do not wait for Argo CD: run the current commit now and check it
bash scripts/k3s.sh deploy <commit>    # any other version that was built
bash scripts/k3s.sh rollback    # the previous version; run it again to undo the rollback
bash scripts/k3s.sh status
bash scripts/k3s.sh check       # inside the cluster, then on the domain
```

`deploy` and `rollback` push to the branch `deploy`, so they need write access to the repository. `deploy` returns to the previous version if the new one fails its check. A domain that does not answer yet is reported but does not undo a deployment. The next push to `main` deploys that version, also after a rollback.

These commands need access to the cluster. Give it once with a kubeconfig, for example the one Rancher offers for download:

```sh
bash scripts/k3s.sh kubeconfig <file>
```

The file on the k3s server itself, `/etc/rancher/k3s/k3s.yaml`, names the server as `127.0.0.1`. With that one, add `--server https://<address>:6443`.

It is added to `~/.kube/config` as the context `k3s`, next to any clusters already there, so `kubectl` works everywhere on this computer. **A kubeconfig is a password to the cluster. Never put one in this repository, which is public.** Delete the file you copied from once this works.

### The leaderboard

It runs in the same pod as the game and keeps its file on the volume `soul-stealer-rpg-board`, which Argo CD never removes. `server/admin.ts` looks after it: `list`, `rename <place> <name>`, `remove <place>`, `backup <file>`, `restore <file>`, and `doubts` for the runs of the last week that the replay did not bear out.

```sh
kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg -c board -- node server/admin.ts list
```

**Seasons.** The leaderboard asks the world once a minute when the seasons are, at `WORLD_URL` in `deploy/k3s/app.yaml`. Nothing in that is secret, so there is no key. While the world is away the leaderboard goes on by the dates that it has heard last, and says so on the page. `/api/healthz` names under `seasons` how many it knows, whether they are shown, and when it has heard them. Nobody has begun a season so far: that takes [one command](mmorpg/operations.md#mua).

Many doubts at once mean a bug in the game rather than many forgers: something in `src/game` does not play the same twice.

**Copies.** The volume keeps one of each of the last seven days, in `/data/copies`. Because it lives on one node and is lost with it, the workflow [board copy](https://github.com/nguyenbinhanltv/soul-stealer-rpg/actions/workflows/board-copy.yml) also fetches the board every night and keeps it for 30 days as an artifact. GitHub sends a mail when that fails, and stops it after 60 days without a change to the repository. By hand:

```sh
curl -f https://soul-stealer.alandev.io.vn/api/export -o board.ndjson
```

To put a copy back, which adds it to what is there:

```sh
kubectl -n indie-game-libraries exec -i deploy/soul-stealer-rpg -c board -- node server/admin.ts restore - < board.ndjson
kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg -c board -- node server/admin.ts restore /data/copies/board-2026-12-25.sqlite
```

An export holds no key of any player. Each one gets his line back the next time he opens the game.

## The domain

The game answers at `soul-stealer.alandev.io.vn`. ingress-nginx receives the traffic and turns plain HTTP into HTTPS, and cert-manager fetches the certificate from Let's Encrypt and renews it.

To move the game to another domain, point a DNS record for it at the cluster and change the name in these places:

| File | What it is for |
|---|---|
| `deploy/k3s/app.yaml` | Both Ingresses, each once under `tls` and once under `rules`, and `WORLD_ORIGIN` |
| Google console | The authorized redirect URI of the client |
| `scripts/k3s.sh` | `DOMAIN`, the address that is checked after a deployment |
| `package.json`, `README.md`, `docs/` | Links |

## On a new cluster

Install Argo CD, ingress-nginx, cert-manager with the `letsencrypt-prod` issuer, CloudNativePG and Longhorn. The registry package must be public for anonymous pulls. Point DNS at the ingress. In the destination namespace, create the invitation Secret once before enabling the world. Keep the code in a private file outside the public repository, readable only by the operator. Generate a new file only on first setup.

```sh
umask 077
invite="$(mktemp)"
openssl rand -hex 16 | tr -d '\n' > "$invite"
kubectl -n indie-game-libraries create secret generic soul-stealer-rpg-world-access --from-file=WORLD_INVITE="$invite"
```

Save the invitation in a private password manager, remove the temporary file and register the application once.

```sh
kubectl apply -f deploy/k3s/argocd-application.yaml
```

## Run a release on one computer

```sh
bash scripts/deploy.sh local --port 8080    # vite preview, reachable from this computer only
bash scripts/deploy.sh docker --port 8080   # nginx in a container, reachable from your network too
bash scripts/deploy.sh status
bash scripts/deploy.sh rollback             # run it again to undo the rollback
bash scripts/deploy.sh stop
```

Each release is checked before it counts: the page, its scripts and styles, every model and the security headers. If the check fails, the release that was running comes back. The last five are kept, in `releases/` or as Docker images. State and logs are in `.deploy/`.

## Troubleshooting

- **`port 8080 is used by another program`.** Pass `--port` with another number. The message includes the command that shows what is using it.
- **`FAIL nothing answers on ...`** The server did not start. See `.deploy/local/server.log`, or `docker logs soul-stealer-rpg-web`.
- **The leaderboard is closed on the cluster, or takes no runs.** See `kubectl -n indie-game-libraries logs deploy/soul-stealer-rpg -c board`. `/api/healthz` names the rules it judges by and says how many runs wait.
- **`no image for commit ...`** The workflow for that commit has not finished, failed, was skipped, or the commit was never pushed.
- **`the server certificate does not cover this address`.** On the k3s server, add the address as `tls-san` in `/etc/rancher/k3s/config.yaml` and restart k3s.
