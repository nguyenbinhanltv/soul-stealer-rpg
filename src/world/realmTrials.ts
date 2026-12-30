import { doors, proof, type Door, type RealmBook } from './progression';
import { requireRule } from './rules';
import { say, thing, type PlainCode, type Saying } from './say';

// A slow practice route. The question ID includes both persisted cursors so
// a delayed click cannot answer the next question, even on a resumed run.
export type Beat = [situation: PlainCode, actions: PlainCode[], answer: number, hint: PlainCode];
export const drills: Record<Door, Beat[][]> = {
  bamboo: [
    [
      [
        'way.bamboo0x0',
        ['way.between', 'way.pastPost', 'way.offField'],
        1,
        'lessons.bamboo0x0',
      ],
      [
        'way.bamboo0x1',
        ['way.stepAside', 'way.straightBack', 'way.standStill'],
        0,
        'lessons.bamboo0x1',
      ],
    ],
  ],
  rhythm: [
    [
      [
        'craft.ringWide',
        ['craft.cutAtOnce', 'craft.throw', 'way.waitRing'],
        2,
        'lessons.rhythm0x0',
      ],
      [
        'way.rhythm0x1',
        ['way.turnAway', 'craft.parryThenThrow', 'way.straightBack'],
        1,
        'lessons.rhythm0x1',
      ],
    ],
    [
      [
        'way.rhythm1x0',
        ['field.dashSideways', 'way.backAlong', 'craft.throwAtOnce'],
        0,
        'lessons.rhythm1x0',
      ],
      [
        'way.rhythm1x1',
        ['way.waitNext', 'craft.throw', 'craft.putAway'],
        1,
        'lessons.rhythm1x1',
      ],
    ],
  ],
  return: [
    [
      [
        'way.return0x0',
        ['way.toLantern', 'way.leadWest', 'way.byLantern'],
        1,
        'lessons.return0x0',
      ],
      [
        'way.return0x1',
        ['way.dodgeNorth', 'way.chasePost'],
        0,
        'lessons.return0x1',
      ],
    ],
    [
      [
        'craft.woodenArms',
        ['way.strikeFirst', 'way.waitBlow'],
        1,
        'lessons.return1x0',
      ],
      [
        'way.return1x1',
        ['way.strikeBack', 'way.toDock'],
        0,
        'lessons.return1x1',
      ],
    ],
    [
      [
        'way.return2x0',
        ['way.lanternOver', 'way.goAhead'],
        1,
        'lessons.return2x0',
      ],
      [
        'way.return2x1',
        ['way.chase', 'way.waitThere', 'way.escort'],
        2,
        'lessons.return2x1',
      ],
    ],
  ],
};

/** A form that has been passed, once more. The book is not even passed in, so nothing in it can change. */
export type Round = { form: number; stage: number; wrong?: boolean };
export const repeat = (id: Door, at: Round, choice: number): Round =>
  choice === drills[id][at.form][at.stage][2]
    ? { form: at.form, stage: at.stage + 1 }
    : { form: at.form, stage: at.stage, wrong: true };

export function answerTrial(book: RealmBook, command: string): Saying {
  const [, id, step, stage, choice] = /^lesson:(bamboo|rhythm|return):(\d):(\d):(\d)$/.exec(command) ?? [];
  const index = doors.findIndex((g) => g.id === id);
  const gate = doors[index];
  requireRule(gate && index <= book.passed, 'refusals.trialClosed');
  const trial = book.trials[gate.id];
  const exercise = drills[gate.id][Number(step)];
  const question = exercise?.[Number(stage)];
  requireRule(
    question && +step === trial.steps.length && +stage === trial.stage && +choice < question[1].length,
    'refusals.trialChanged',
  );
  if (+choice !== question[2]) {
    trial.wrong = true;
    return say(`lessons.${gate.id}${step}x${stage}` as PlainCode);
  }
  delete trial.wrong;
  trial.stage++;
  if (trial.stage < exercise.length) return say('receipts.rightBeat');
  proof(book, gate.id, +step, 'lesson', 'shore/dummy');
  const door = thing(gate.id),
    n = trial.steps.length;
  return n === gate.hints.length ? say('receipts.lessonDone', { door }) : say('receipts.formSaved', { door, n });
}
