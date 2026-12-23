# Hồn Kiếm

A 3D action RPG for the browser. A lone ronin fights on a lantern pond with a fan of spirit blades that devour the souls of the fallen.

It is a static site: Vite, Three.js, React and TypeScript, with models built by Blender scripts. There is no server code and no database.

## Requirements

- Node.js 20.19+, or 22.12 and newer
- pnpm 9 (`corepack enable pnpm`, or `npm install --global pnpm@9`)
- A browser with WebGL 2 and hardware acceleration
- Only to rebuild the models: Blender 5.2

## Quick start

```sh
pnpm install
pnpm dev
```

Open the address it prints. The models are already in the repository, so Blender is not needed to play or to change the code.

For the browser check and the models, `bash scripts/setup.sh` also installs Chromium and, on Apple silicon Macs, Blender. On other systems it stops if Blender is missing: install that yourself and set `BLENDER_BIN`, or leave it out and run `pnpm exec playwright install chromium`.

## Controls

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | W A S D or arrow keys | Drag on the left side |
| Dash through attacks | Space or Shift | Dash |
| Throw and recall blades | E, K or right mouse button | Volley |
| Change target | Q | |
| Auto-slash on or off | F | Auto |
| Slash by hand | J or left mouse button | Turn Auto off, hold Slash |
| Change season | 1, 2, 3 | Buttons at the top right |
| Performance panel | F3 or `` ` `` | Button at the top right |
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

`scripts/blender/models/*.py` describe the models in code. `pnpm assets:build` runs them in Blender, optimises the result and writes `public/assets/*.glb` and `manifest.json`. Use `--only ronin,husk` to build just some. `pnpm assets:check` compares names, clips and budgets with `scripts/assets/contract.json`.

Commit the GLB files together with the manifest. The game requests each model with its hash from the manifest, so browsers fetch a changed model again.

## Layout

| Folder | Contents |
|---|---|
| `src/game` | Rules of the game, without any graphics |
| `src/render` | Three.js scene, characters, effects |
| `src/ui` | React interface |
| `src/engine` | Ties them together: loop, input, cleanup |
| `scripts` | Setup, models, checks, deployment |
| `deploy` | nginx and Kubernetes files |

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

The game runs in the namespace `soul-stealer-rpg` at `soul-stealer.alandev.io.vn`. The cluster needs ingress-nginx, and cert-manager with an issuer named `letsencrypt-prod` for the certificate.

Before the first deployment:

1. Push to `main` and wait for the `image` workflow under Actions. It runs the checks, builds the image, tests it and publishes it to GitHub's registry under the commit id.
2. Check that the package is public in its settings on GitHub. The cluster pulls it without a password.
3. Point a DNS record for `soul-stealer.alandev.io.vn` at the cluster.
4. Install `kubectl` here.

Give the script access to the cluster with a kubeconfig, for example the one Rancher offers for download:

```sh
bash scripts/k3s.sh kubeconfig <file>
```

The file on the k3s server itself, `/etc/rancher/k3s/k3s.yaml`, names the server as `127.0.0.1`. With that one, add `--server https://<address>:6443`.

It is added to `~/.kube/config` as the context `k3s`, next to any clusters already there, so `kubectl` works everywhere on this computer. **A kubeconfig is a password to the cluster. Never put one in this repository, which is public.** Delete the file you copied from once this works.

Then:

```sh
bash scripts/k3s.sh deploy      # the image built for the current commit; or name another commit
bash scripts/k3s.sh status
bash scripts/k3s.sh check       # inside the cluster, then on the domain
bash scripts/k3s.sh rollback    # the previous version
```

`deploy` replaces the pods one at a time, runs the same health check, and returns to the previous version if that fails. A domain that does not answer yet is reported but does not undo a deployment.

## Troubleshooting

- **The game says it could not start WebGL 2.** Turn on hardware acceleration in the browser, or try another one.
- **`port 8080 is used by another program`.** Pass `--port` with another number. The message includes the command that shows what is using it.
- **`FAIL nothing answers on ...`** The server did not start. See `.deploy/local/server.log`, or `docker logs soul-stealer-rpg-web`.
- **`manifest: 8 models, expected 9`.** A model has not been built. Run `pnpm assets:build`.
- **`Blender not found`.** Set `BLENDER_BIN` to the Blender executable.
- **`no image for commit ...`** The workflow for that commit has not finished, failed, or the commit was never pushed.
- **`the server certificate does not cover this address`.** On the k3s server, add the address as `tls-san` in `/etc/rancher/k3s/config.yaml` and restart k3s.
