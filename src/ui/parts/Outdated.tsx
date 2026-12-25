import { useHud } from '../store';

/** Now and then a page stays open for so long that the leaderboard has forgotten the game it plays. */
export function Outdated({ className }: { className: string }) {
  const outdated = useHud((s) => s.outdated);
  if (!outdated) return null;
  return (
    <p className={className} role="status">
      The game has changed since this page was opened. Runs no longer reach the leaderboard.{' '}
      <button type="button" className="link" onClick={() => location.reload()}>
        Load the new version
      </button>
    </p>
  );
}
