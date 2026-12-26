/** Ties one GameApp to the life of the page and lays the interface over it. */
import { useEffect, useRef, useState } from 'react';
import type { GameApp } from '../engine/GameApp';
import { initSaves } from '../storage/database';
import { Interface } from './Interface';
import { hud } from './store';

const NO_WEBGL = 'This browser could not start WebGL 2. Turn on hardware acceleration or try another browser, then reload.';

function reasonFor(error: unknown): string {
  if (!document.createElement('canvas').getContext('webgl2')) return NO_WEBGL;
  return error instanceof Error ? error.message : String(error);
}

/** Creates the game inside `host` and loads it. The returned function undoes all of it, at any point. */
function launch(host: HTMLElement, onReady: (app: GameApp | null) => void): () => void {
  let app: GameApp | null = null;
  let cancelled = false;
  // The engine is most of the download; fetching it separately puts the loading screen up first.
  Promise.all([import('../engine/GameApp'), initSaves()])
    .then(([engine]) => {
      if (cancelled) return;
      app = new engine.GameApp(host, hud);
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

export function App() {
  const host = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<GameApp | null>(null);

  useEffect(() => {
    if (host.current) return launch(host.current, setGame);
  }, []);

  return (
    <>
      <div ref={host} className="stage" />
      <Interface game={game} />
    </>
  );
}
