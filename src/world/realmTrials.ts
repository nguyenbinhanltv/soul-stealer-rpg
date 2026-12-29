import { doors, proof, type Door, type RealmBook } from './progression';
import { requireRule } from './rules';
import { say, thing, type PlainCode, type Saying } from './say';

// A slow practice route. The question ID includes both persisted cursors so
// a delayed click cannot answer the next question, even on a resumed run.
export type Beat = [situation: string, actions: string[], answer: number, hint: string];
export const drills: Record<Door, Beat[][]> = {
  bamboo: [
    [
      [
        'Sau cọc là tấm bia. Hình nhân sắp nện.',
        ['Đứng giữa hai vật', 'Dẫn đòn qua cọc', 'Lùi khỏi bãi'],
        1,
        'Dẫn hình nhân tới sát cọc để thân tre đổ về phía bia.',
      ],
      [
        'Dải nện đã dừng trên cọc. Đầu tre sẽ đổ về phía trước.',
        ['Bước sang bên', 'Lùi thẳng', 'Đứng yên'],
        0,
        'Tránh cả dải nện lẫn hướng ngã của cây.',
      ],
    ],
  ],
  rhythm: [
    [
      [
        'Vòng báo còn rộng. Kiếm đã sẵn sàng.',
        ['Chém ngay', 'Phóng kiếm', 'Chờ vòng khép'],
        2,
        'Đọc động tác của hình nhân trước khi đáp trả.',
      ],
      [
        'Vòng vừa khép, mũi đao chạm tầm.',
        ['Quay đi', 'Đỡ rồi phóng', 'Lùi thẳng'],
        1,
        'Đỡ chuẩn rồi phóng phi kiếm trong 4 giây.',
      ],
    ],
    [
      [
        'Một vệt sáng kéo dọc lối, bên trái còn trống.',
        ['Lướt ngang', 'Lùi dọc vệt', 'Phóng ngay'],
        0,
        'Rời hướng đòn khi dải sáng khép lại.',
      ],
      [
        'Vừa né đúng nhịp. Hình nhân vẫn trong tầm.',
        ['Chờ đòn sau', 'Phóng kiếm', 'Cất kiếm'],
        1,
        'Đáp trả trong nhịp vừa mở.',
      ],
    ],
  ],
  return: [
    [
      [
        'Cú nện đang theo chân bạn. Đèn nằm phía đông.',
        ['Lùi về đèn', 'Dẫn sang tây', 'Đứng cạnh đèn'],
        1,
        'Đưa dải nện ra xa chiếc đèn.',
      ],
      ['Đã khóa hướng nện. Một cọc phía tây sắp đổ.', ['Né sang bắc', 'Đuổi theo cọc'], 0, 'Lách ngang qua mép dải.'],
    ],
    [
      [
        'Với kiếm mộc, bạn chỉ đủ một lần phản kích.',
        ['Đánh trước', 'Chờ đòn tới'],
        1,
        'Dành nhịp đánh cho lúc đối phương mất thế.',
      ],
      ['Đòn vừa bị chặn. Mục tiêu còn trong tầm.', ['Phản kích', 'Quay về bến'], 0, 'Đáp lại ngay trong nhịp đỡ.'],
    ],
    [
      [
        'Cầu hẹp, một luồng sáng còn chắn ngang.',
        ['Đưa đèn qua', 'Đi trước dò lối'],
        1,
        'Giữ đèn phía sau khi đường còn bị chặn.',
      ],
      [
        'Lối đã yên. Quái khác đang chạy khỏi đường.',
        ['Đuổi theo', 'Đứng chờ', 'Hộ tống đèn'],
        2,
        'Điều cần giữ là ngọn đèn.',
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
