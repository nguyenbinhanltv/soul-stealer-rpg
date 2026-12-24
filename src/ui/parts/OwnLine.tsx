/** What a player can do about his own line on the leaderboard: another name, another device, or off it. */
import { useEffect, useState } from 'react';
import { CODE, NAME } from '../../../server/protocol';
import type { Own } from '../../net/ladder';
import { useHud, type GameCommands } from '../store';
import { Button } from './Button';
import { LineForm } from './LineForm';
import { REFUSALS } from './refusals';

const DONE: Record<Extract<Own, { state: 'done' }>['what'], string> = {
  renamed: 'The leaderboard has your new name.',
  linked: 'This device now plays for the same line as the other one.',
  left: 'You are off the leaderboard, with all your runs.',
};

/** Turns true when the time has come. */
function usePast(moment: number): boolean {
  const [past, setPast] = useState(false);
  useEffect(() => {
    setPast(false);
    const timer = setTimeout(() => setPast(true), Math.max(0, moment - Date.now()));
    return () => clearTimeout(timer);
  }, [moment]);
  return past;
}

function Code({ code, until }: { code: string; until: number }) {
  const past = usePast(until);
  if (past) return <p>The code has run out.</p>;
  const half = CODE.length / 2;
  return (
    <>
      <p className="own__code display" aria-label={[...code].join(' ')}>
        {code.slice(0, half)} {code.slice(half)}
      </p>
      <p>Enter it there within ten minutes. It works once.</p>
    </>
  );
}

function News({ own }: { own: Own }) {
  if (own.state === 'busy') return 'One moment';
  if (own.state === 'failed') return own.reason === 'request' ? 'There is no line of yours on the leaderboard yet.' : REFUSALS[own.reason];
  return own.state === 'done' ? DONE[own.what] : null;
}

function Leaving({ game }: { game: GameCommands }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <Button onClick={() => setSure(true)}>Leave the leaderboard</Button>;
  return (
    <>
      <p>This takes your name and all your runs off it, for good. Backups forget them within a month. Your farthest run stays on this device.</p>
      <div className="own__choice" role="group" aria-label="Leave the leaderboard?">
        <Button onClick={() => setSure(false)}>Stay</Button>
        <Button
          onClick={() => {
            setSure(false);
            game.leaveLadder();
          }}
        >
          Take me off
        </Button>
      </div>
    </>
  );
}

export function OwnLine({ game }: { game: GameCommands }) {
  const own = useHud((s) => s.own);
  const name = useHud((s) => s.playerName);
  return (
    <div className="own">
      <p className="own__news" role="status">
        <News own={own} />
      </p>
      {name && (
        <section className="own__part">
          {/* Begins anew with the name that was taken over from the other device. */}
          <LineForm key={name} label="Your name on the leaderboard" action="Change it" initial={name} maxLength={NAME.longest * 2} onSubmit={(text) => game.rename(text)} />
        </section>
      )}
      <section className="own__part">
        <h3 className="own__title display">Another device</h3>
        <p>Phone and computer can share one line. The better of their runs counts.</p>
        {own.state === 'code' ? <Code code={own.code} until={own.until} /> : name && <Button onClick={() => game.makeCode()}>Get a code for the other device</Button>}
        <LineForm label="Code from the other device" action="Join" maxLength={CODE.length + 4} code onSubmit={(text) => game.useCode(text)} />
      </section>
      {name && (
        <section className="own__part">
          <Leaving game={game} />
        </section>
      )}
      <p className="own__kept">The leaderboard keeps your name and your best runs, and for a week at most the keys you pressed, to check a run. It knows this device by a random number, and nothing else about you.</p>
    </div>
  );
}
