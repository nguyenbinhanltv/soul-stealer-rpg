/** The last run on its way to the leaderboard: the name, then the place, or what went wrong. */
import { useId, useState, type FormEvent } from 'react';
import { NAME, type Refusal, type Standing } from '../../../server/protocol';
import { count, ordinal } from '../format';
import { useHud, type GameCommands } from '../store';
import { Button } from './Button';

const REASONS: Record<Refusal, string> = {
  name: `Use ${NAME.shortest} to ${NAME.longest} letters, digits or spaces.`,
  ticket: 'The leaderboard no longer knows this run.',
  result: 'The leaderboard did not accept this run.',
  request: 'The leaderboard did not accept this run.',
  busy: 'Too many tries. Wait a moment.',
  down: 'The leaderboard cannot be reached.',
};

function placing({ all, week }: Standing): string {
  const among = all.total === 1 ? '1 player' : `${count(all.total)} players`;
  return `${ordinal(all.place)} of ${among}, ${ordinal(week.place)} this week`;
}

function NameForm({ onSign }: { onSign(name: string): void }) {
  const known = useHud((s) => s.playerName);
  const [name, setName] = useState(known);
  const field = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSign(name);
  };
  return (
    <form className="signature__form" onSubmit={submit}>
      <label className="menu__label" htmlFor={field}>
        Your name on the leaderboard
      </label>
      <div className="signature__line">
        <input
          id={field}
          className="signature__field"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={NAME.longest * 2}
          autoComplete="nickname"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="done"
        />
        <button type="submit" className="button display">
          Enter it
        </button>
      </div>
    </form>
  );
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
        {entry.state === 'sending' && 'Entering the leaderboard'}
        {entry.state === 'refused' && REASONS[entry.reason]}
        {entry.state === 'placed' && !renaming && (
          <>
            <bdi className="signature__name display">{name}</bdi>
            <span>{placing(entry.standing)}</span>
          </>
        )}
      </p>
      {asks && <NameForm onSign={sign} />}
      {entry.state === 'placed' && !renaming && (
        <button type="button" className="link" onClick={() => setRenaming(true)}>
          Change name
        </button>
      )}
      {entry.state === 'refused' && entry.again && !asks && <Button onClick={() => sign(name)}>Try again</Button>}
    </div>
  );
}
