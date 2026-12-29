/** The last run on its way to the leaderboard: the name, then the place, or what went wrong. */
import { useState } from 'react';
import { NAME, type Standing } from '../../../server/protocol';
import type { Entry } from '../../net/ladder';
import { count, ordinal } from '../format';
import { useHud, type GameCommands } from '../store';
import { Button } from './Button';
import { LineForm } from './LineForm';
import { REFUSALS } from './refusals';

function placing({ all, day, week }: Standing): string {
  const { total } = day ?? all;
  const among = total === 1 ? '1 player' : `${count(total)} players`;
  if (day) return `${ordinal(day.place)} of ${among} in the trial of the day`;
  return `${ordinal(all.place)} of ${among}, ${ordinal(week.place)} this week`;
}

function News({ entry, name }: { entry: Entry; name: string }) {
  switch (entry.state) {
    case 'sending':
      return 'Entering the leaderboard';
    case 'checking':
      return 'The leaderboard is playing your run again to check it';
    case 'apart':
      return 'The leaderboard was out of reach when this run began, so it does not count there.';
    case 'refused':
      return REFUSALS[entry.reason];
    case 'placed': {
      const { ahead } = entry.standing;
      return (
        <>
          <bdi className="signature__name display">{name}</bdi>
          <span>{placing(entry.standing)}</span>
          {ahead && (
            <span className="signature__ahead">
              Next to beat: <bdi>{ahead.name}</bdi>, floor {ahead.wave}, {count(ahead.points)} points
            </span>
          )}
        </>
      );
    }
    default:
      return null;
  }
}

export function Signature({ game }: { game: GameCommands }) {
  const entry = useHud((s) => s.entry);
  const name = useHud((s) => s.playerName);
  const [renaming, setRenaming] = useState(false);
  if (entry.state === 'none') return null;

  const sign = (wanted: string) => {
    setRenaming(false);
    game.sign(wanted);
  };
  const asks = entry.state === 'unsigned' || renaming || (entry.state === 'refused' && entry.reason === 'name');
  return (
    <div className="signature">
      <p className="signature__news" role="status">
        {!renaming && <News entry={entry} name={name} />}
      </p>
      {asks && <LineForm label="Your name on the leaderboard" action="Enter it" initial={name} maxLength={NAME.longest * 2} onSubmit={sign} />}
      {entry.state === 'placed' && !renaming && (
        <button type="button" className="link" onClick={() => setRenaming(true)}>
          Change name
        </button>
      )}
      {entry.state === 'refused' && entry.again && !asks && <Button onClick={() => sign(name)}>Try again</Button>}
      {entry.state === 'refused' && entry.reason === 'rules' && <Button onClick={() => location.reload()}>Load the new version</Button>}
    </div>
  );
}
