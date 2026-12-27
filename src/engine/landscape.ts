/** One request per visit to play. Some browsers only allow lock from fullscreen.
 * An unsupported or denied request must never block entering or resuming play. */
export const PHONE = '(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 600px)';
interface Session {
  fullscreen: boolean;
  requested: boolean;
  stop: AbortController;
}
let session: Session | undefined;

export function leaveLandscape() {
  const active = session;
  if (!active) return;
  session = undefined;
  active.stop.abort();
  if (active.requested) {
    try {
      screen.orientation?.unlock?.();
    } catch {
      /* already released by the OS */
    }
  }
  if (active.fullscreen && document.fullscreenElement === document.documentElement) {
    void document.exitFullscreen().catch(() => {});
  }
}

export async function enterLandscape() {
  if (session || typeof matchMedia !== 'function' || !matchMedia(PHONE).matches) return;
  const orientation = screen.orientation as (ScreenOrientation & { lock?(mode: 'landscape'): Promise<void> }) | undefined;
  if (!orientation?.lock) return;
  const current: Session = { fullscreen: false, requested: false, stop: new AbortController() };
  session = current;
  const signal = current.stop.signal;
  const root = document.documentElement;
  window.addEventListener('pagehide', leaveLandscape, { signal });
  document.addEventListener(
    'fullscreenchange',
    () => {
      if (!document.fullscreenElement && current.fullscreen) leaveLandscape();
    },
    { signal },
  );
  if (!document.fullscreenElement && document.fullscreenEnabled && !matchMedia('(display-mode: standalone)').matches) {
    try {
      await root.requestFullscreen();
      if (session !== current) {
        if (!session && document.fullscreenElement === root) await document.exitFullscreen();
        return;
      }
      current.fullscreen = document.fullscreenElement === root;
    } catch {
      /* try lock directly where available */
    }
  }
  if (session !== current) return;
  current.requested = true;
  try {
    await orientation.lock('landscape');
    if (!session) orientation.unlock();
  } catch {
    /* the inline tip also works on devices with rotation locked */
  }
}
