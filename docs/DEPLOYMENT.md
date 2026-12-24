# Deployment

| | |
|---|---|
| Live site | https://soul-stealer.alandev.io.vn |
| Leaderboard | https://soul-stealer.alandev.io.vn/api/scores, on the same domain |
| Runs on | A k3s cluster with one node, in the namespace `indie-game-libraries`, which it shares with other games |
| Kept in step by | Argo CD, application `soul-stealer-rpg`, from the branch `deploy` of this repository |
| Images | `ghcr.io/nguyenbinhanltv/soul-stealer-rpg` |

## Deploy to the cluster

**Push to `main`.** The [`image` workflow](../.github/workflows/image.yml) then:

1. runs the checks, builds two images, the game and the leaderboard, tries them together and publishes them to GitHub's registry as `<commit id>` and `<commit id>-board`;
2. writes `deploy/k3s/app.yaml` with that commit id to the branch `deploy`.

Argo CD notices the branch within about three minutes and starts the new pod before it stops the old one. A version that does not become ready never receives a player: the previous pod keeps running. The leaderboard may fail to answer for a few seconds while the pods change.

A commit that only changes documents does not need a new version. Put `[skip ci]` in its message, and the workflow does not run.

Do not change the game with `kubectl`. Argo CD puts back whatever the branch says.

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
| `deploy/k3s/app.yaml` | The Ingress, once under `tls` and once under `rules` |
| `scripts/k3s.sh` | `DOMAIN`, the address that is checked after a deployment |
| `package.json`, `README.md`, `docs/` | Links |

## On a new cluster

It needs Argo CD, ingress-nginx, and cert-manager with an issuer named `letsencrypt-prod`. The package must be public in its settings on GitHub, because the cluster pulls it without a password. Point a DNS record for the domain at the cluster, then register the game once:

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
