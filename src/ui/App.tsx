/** Ties one GameApp to the life of the page and lays the interface over it. */
import { useEffect, useRef, useState, Suspense } from 'react';
import type { GameApp } from '../engine/GameApp';
import type { LoadedAssets } from '../render/assets';
import type { Call, JoinWorld, Newcomer } from './WorldEntry';
import { flags } from '../flags';
import { enter, t } from '../i18n';
import { initSaves } from '../storage/database';
import { Interface } from './Interface';
import { askEarly } from './lobby/useSession';
import { hud } from './store';
import { worldPage } from './worldPage';

function reasonFor(error: unknown): string {
  if (!document.createElement('canvas').getContext('webgl2')) return t('carried.noWebgl');
  return error instanceof Error ? error.message : String(error);
}

/** Creates the game inside `host` and loads it. The returned function undoes all of it, at any point. */
function launch(host: HTMLElement, prepareRuns: boolean, onReady: (app: GameApp | null) => void): () => void {
  let app: GameApp | null = null;
  let cancelled = false;
  // The engine is most of the download; fetching it separately puts the loading screen up first.
  Promise.all([import('../engine/GameApp'), initSaves()])
    .then(([engine]) => {
      if (cancelled) return;
      app = new engine.GameApp(host, hud, undefined, prepareRuns);
      onReady(app);
      return app.load();
    })
    .catch((error: unknown) => {
      if (!cancelled) hud.set({ screen: 'error', error: reasonFor(error) });
    });
  return () => {
    cancelled = true;
    onReady(null);
    app?.dispose();
  };
}

const worldEnabled = import.meta.env.VITE_WORLD === '1';
const World = worldEnabled ? worldPage(() => import('./World')) : null;

export function App() {
  const host = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<GameApp | null>(null);
  const [worldAssets, playWorld] = useState<LoadedAssets | null>(null);
  const [newcomer, welcome] = useState<Newcomer>();
  const [arena, seek] = useState(false);
  const [call, invite] = useState<Call>();
  const [direct] = useState(() => worldEnabled && new URLSearchParams(location.search).has('world'));

  useEffect(() => {
    if (worldEnabled && flags.hub && !direct) askEarly();
  }, [direct]);
  useEffect(() => {
    if (!worldAssets && host.current) return launch(host.current, !direct, setGame);
  }, [worldAssets, direct]);

  if (World && worldAssets) {
    return <Suspense fallback={<div className="loading"><h1 className="loading__title display">Hồn Kiếm</h1></div>}><World {...{ assets: worldAssets, newcomer, arena, call }} /></Suspense>;
  }
  const joinWorld: JoinWorld = (who, arena = false, call) => {
    const assets = game?.takeAssets();
    if (!assets) return;
    history.replaceState(null, '', '?world');
    enter('world');
    welcome(who);
    seek(arena);
    invite(call);
    playWorld(assets);
  };
  return (
    <>
      <div ref={host} className="stage" />
      <Interface game={game} direct={direct} joinWorld={worldEnabled ? joinWorld : undefined} />
    </>
  );
}
