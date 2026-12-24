# Hồn Kiếm

A 3D action RPG for the browser. A lone ronin fights on a lantern pond with a fan of spirit blades that devour the souls of the fallen.

Each family of blades undoes one sort of enemy. Moon sabres cut a second soul out of a drowned husk, thunder swords tear lanterns and umbrellas out of whatever they are about to do, and mountain breakers crack stone until it gives way. Blades that suit the enemy in sight flare up behind his back.

The game is a static site: Vite, Three.js, React and TypeScript, with models built by Blender scripts. Beside it runs a small leaderboard server, `server/`, with nothing but Node and one SQLite file. Without it the game plays the same and only the board stays closed.

## Requirements

- Node.js 20.19+, or 22.12 and newer. The leaderboard and its tests need 22.13
- pnpm 9 (`corepack enable pnpm`, or `npm install --global pnpm@9`)
- A browser with WebGL 2 and hardware acceleration
- Only to rebuild the models: Blender 5.2

## Quick start

```sh
pnpm install
pnpm dev
```

Open the address it prints. The models are already in the repository, so Blender is not needed to play or to change the code. The leaderboard works here too, with a file of its own: `.data/board.sqlite`.

For the browser check and the models, `bash scripts/setup.sh` also installs Chromium and, on Apple silicon Macs, Blender. On other systems it stops if Blender is missing: install that yourself and set `BLENDER_BIN`, or leave it out and run `pnpm exec playwright install chromium`.

## Controls

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | W A S D or arrow keys | Drag on the left side |
| Dash through attacks; at the last moment it slows every enemy | Space or Shift | Dash |
| Throw and recall blades | E, K or right mouse button | Volley |
| Blade wheel, once fervor is high | R or L | Wheel |
| Next formation: peacock, bell, geese | C or I | Tap the blades |
| Change target | Q | |
| Auto-slash on or off | F | Auto |
| Slash by hand | J or left mouse button | Turn Auto off, hold Slash |
| Change season | 1, 2, 3 | Buttons at the top right |
| Performance panel | F3 or `` ` `` | Button at the top right |
| Sound on or off | M | Button on the title, levels in the pause menu |
| Pause | Esc or P | Button at the top right |

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development server with live reload |
| `pnpm typecheck`, `pnpm test` | Types; simulation and interface tests |
| `pnpm build` | Production build in `dist/` |
| `pnpm verify:web` | Plays the build in headless Chromium and fails on any console error |
| `pnpm verify` | All of the checks above plus `assets:check`, one line for each |
| `pnpm start` | Builds a release and serves it on this computer |
| `pnpm assets:build`, `pnpm assets:check` | Rebuild the models; check them against their contract |

## Models

`scripts/blender/models/*.py` describe the models in code. `pnpm assets:build` runs them in Blender, optimises the result and writes `public/assets/*.glb` and `manifest.json`. Use `--only blades,husk` to build just some. `pnpm assets:check` compares names, clips and budgets with `scripts/assets/contract.json`.

The nine flying weapons are painted by code as well: `scripts/blender/models/blades.py` describes each of them once, and both the mesh and its picture come from that description. [docs/flying-blades-plan.md](docs/flying-blades-plan.md) tells what they mean.

The ronin is made differently. His figure comes from the Character workshop of AAA Studio and lies finished in `scripts/ronin/figure.glb`; his fifteen clips are written in code beside it. `pnpm assets:build --only ronin` puts both together without Blender.

Commit the GLB files together with the manifest. The game requests each model with its hash from the manifest, so browsers fetch a changed model again.

## Layout

| Folder | Contents |
|---|---|
| `src/game` | Rules of the game, without any graphics |
| `src/render` | Three.js scene, characters, effects |
| `src/ui` | React interface |
| `src/engine` | Ties them together: loop, input, cleanup |
| `src/net` | Talks to the leaderboard |
| `server` | The leaderboard: rules, storage, HTTP |
| `scripts` | Setup, models, checks, deployment |
| `deploy` | nginx, Kubernetes and Argo CD files |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts depend on each other. [docs/STATUS.md](docs/STATUS.md) lists what is done, what is unverified and what comes next.

## Run a release on this computer

```sh
bash scripts/deploy.sh local --port 8080    # vite preview, reachable from this computer only
bash scripts/deploy.sh docker --port 8080   # nginx in a container, reachable from your network too
bash scripts/deploy.sh status
bash scripts/deploy.sh rollback             # run it again to undo the rollback
bash scripts/deploy.sh stop
```

Each release is checked before it counts: the page, its scripts and styles, every model and the security headers. If the check fails, the release that was running comes back. The last five are kept, in `releases/` or as Docker images. State and logs are in `.deploy/`.

## Deploy to the k3s cluster

The game runs at https://soul-stealer.alandev.io.vn, in the namespace `indie-game-libraries`, which it shares with other games. Argo CD keeps it in step with the branch `deploy` of this repository.

**To deploy, push to `main`.** The `image` workflow under Actions then:

1. runs the checks, builds two images, the game and the leaderboard, tries them together and publishes them to GitHub's registry as `<commit id>` and `<commit id>-board`;
2. writes `deploy/k3s/app.yaml` with that commit id to the branch `deploy`.

Argo CD notices the branch within about three minutes and starts the new pod before it stops the old one. A version that does not become ready never receives a player: the previous pod keeps running.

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

It runs in the same pod as the game and keeps its file on the volume `soul-stealer-rpg-board`, which Argo CD never removes. `server/admin.ts` lists entries, renames and removes them:

```sh
kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg -c board -- node server/admin.ts list
```

Fetch a copy now and then. The volume lives on one node and is lost with it:

```sh
kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg -c board -- sh -c 'node server/admin.ts backup /data/copy >&2 && cat /data/copy && rm /data/copy' > board.sqlite
```

### On a new cluster

It needs Argo CD, ingress-nginx, and cert-manager with an issuer named `letsencrypt-prod`. The package must be public in its settings on GitHub, because the cluster pulls it without a password. Point a DNS record for the domain at the cluster, then register the game once:

```sh
kubectl apply -f deploy/k3s/argocd-application.yaml
```

## Troubleshooting

- **The game says it could not start WebGL 2.** Turn on hardware acceleration in the browser, or try another one.
- **`port 8080 is used by another program`.** Pass `--port` with another number. The message includes the command that shows what is using it.
- **`FAIL nothing answers on ...`** The server did not start. See `.deploy/local/server.log`, or `docker logs soul-stealer-rpg-web`.
- **`manifest: 9 models, expected 10`.** A model has not been built. Run `pnpm assets:build`.
- **The leaderboard is closed.** Locally: Node is older than 22.13. On the cluster: see `kubectl -n indie-game-libraries logs deploy/soul-stealer-rpg -c board`.
- **`Blender not found`.** Set `BLENDER_BIN` to the Blender executable.
- **`no image for commit ...`** The workflow for that commit has not finished, failed, or the commit was never pushed.
- **`the server certificate does not cover this address`.** On the k3s server, add the address as `tls-san` in `/etc/rancher/k3s/config.yaml` and restart k3s.
