/** Ties one GameApp to the life of the page and lays the interface over it. */
import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import type { GameApp } from '../engine/GameApp';
import type { LoadedAssets } from '../render/assets';
import type { Newcomer } from './WorldEntry';
import { initSaves } from '../storage/database';
import { Interface } from './Interface';
import { Stale } from './screens/Stale';
import { hud } from './store';

const NO_WEBGL = 'This browser could not start WebGL 2. Turn on hardware acceleration or try another browser, then reload.';

function reasonFor(error: unknown): string {
  if (!document.createElement('canvas').getContext('webgl2')) return NO_WEBGL;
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
const World = worldEnabled ? lazy(() => import('./World').catch(() => ({ default: Stale }))) : null;

export function App() {
  const host = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<GameApp | null>(null);
  const [worldAssets, playWorld] = useState<LoadedAssets | null>(null);
  const [newcomer, welcome] = useState<Newcomer>();
  const [direct] = useState(() => worldEnabled && new URLSearchParams(location.search).has('world'));

  useEffect(() => {
    if (!worldAssets && host.current) return launch(host.current, !direct, setGame);
  }, [worldAssets, direct]);

  if (World && worldAssets) {
    return <Suspense fallback={<div className="loading"><h1 className="loading__title display">Hồn Kiếm</h1></div>}><World assets={worldAssets} newcomer={newcomer} /></Suspense>;
  }
  const joinWorld = (who?: Newcomer) => {
    const assets = game?.takeAssets();
    if (!assets) return;
    history.replaceState(null, '', '?world');
    welcome(who);
    playWorld(assets);
  };
  return (
    <>
      <div ref={host} className="stage" />
      <Interface game={game} direct={direct} joinWorld={worldEnabled ? joinWorld : undefined} />
    </>
  );
}
