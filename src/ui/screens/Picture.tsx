/** Họa Quyển: the run waits, the camera goes wherever he likes, and the moment becomes a picture. */
import { useEffect, useRef, useState } from 'react';
import { BIOME_NAMES } from '../../game/config';
import { useFocusWhen } from '../hooks';
import { Button, Key } from '../parts/Button';
import { PaintChoice } from '../parts/Choice';
import { PadKey } from '../parts/PadKey';
import { Turntable } from '../parts/Turntable';
import { inscribe, keep, type Inscription } from '../picture';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';
import { PAGES } from './pages';

/** How far one press of a key moves the view, in shares of its height. */
const STEP = 0.06;
const STEPS: Record<string, readonly [number, number]> = { KeyW: [0, STEP], KeyS: [0, -STEP], KeyA: [-STEP, 0], KeyD: [STEP, 0] };

function useInscription(): Inscription {
  const style = useHud((s) => s.paint);
  const season = useHud((s) => s.biome);
  const wave = useHud((s) => s.wave);
  const duel = useHud((s) => s.duel);
  return { style, season, line: duel ? `A duel, ${PAGES[duel].meaning.toLowerCase()}` : `Wave ${wave}, ${BIOME_NAMES[season].meaning.toLowerCase()}` };
}

/** The seal and the words where they will be in the picture. */
function Seal({ style, season, line }: Inscription) {
  const sheet = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = sheet.current;
    if (!canvas) return;
    const draw = () => {
      const { clientWidth, clientHeight } = canvas;
      canvas.width = clientWidth * devicePixelRatio;
      canvas.height = clientHeight * devicePixelRatio;
      const context = canvas.getContext('2d');
      if (context) inscribe(context, canvas.width, canvas.height, { style, season, line });
    };
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [style, season, line]);
  return <canvas ref={sheet} className="picture__seal" aria-hidden="true" />;
}

function Hints({ touch }: { touch: boolean }) {
  const pad = useHud((s) => s.pad);
  if (touch) return <p className="picture__hints">One finger turns, two come nearer and move along</p>;
  if (pad) {
    return (
      <p className="picture__hints">
        Right stick turns, <PadKey brand={pad} part="r2" /> nearer, <PadKey brand={pad} part="l2" /> further
      </p>
    );
  }
  return (
    <p className="picture__hints">
      Drag to turn, scroll to come nearer, <Key>W</Key> <Key>A</Key> <Key>S</Key> <Key>D</Key> to move
    </p>
  );
}

export function Picture({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const save = useRef<HTMLButtonElement>(null);
  const inscription = useInscription();
  const [saved, setSaved] = useState(false);
  useFocusWhen(open, save);
  useEffect(() => {
    if (!open) return;
    const move = (event: KeyboardEvent) => {
      const step = STEPS[event.code];
      if (step && !event.metaKey && !event.ctrlKey) game.driftPicture(...step);
    };
    window.addEventListener('keydown', move);
    return () => window.removeEventListener('keydown', move);
  }, [game, open]);

  const take = async () => {
    const picture = game.takePicture();
    const context = picture?.getContext('2d');
    if (!picture || !context) return;
    await document.fonts.load('italic 500 20px "Hon Kiem Display"');
    inscribe(context, picture.width, picture.height, inscription);
    setSaved(await keep(picture, `hon-kiem-${inscription.line.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, touch));
  };

  return (
    <Menu className="picture" labelledBy="picture-title" open={open} modal>
      <Turntable game={game} drifts />
      <Seal {...inscription} />
      <div className="picture__bar">
        <h2 id="picture-title" className="picture__title display" lang="vi">
          Họa Quyển
        </h2>
        <PaintChoice
          onChange={(style) => {
            setSaved(false);
            game.setPaint(style);
          }}
        />
        <Button ref={save} primary onClick={() => void take()}>
          Save picture
        </Button>
        <Button onClick={() => game.closePicture()}>Back</Button>
        <p className="picture__said" role="status">
          {saved && 'Saved'}
        </p>
        <Hints touch={touch} />
      </div>
    </Menu>
  );
}
