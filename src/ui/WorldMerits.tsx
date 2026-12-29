import { useWords, whyNot } from './words';
import { useT } from '../i18n/useT';
import { serverNow } from '../net/world';
import { previewOf } from '../world/compare';
import { enabled } from '../world/journey';
import { useState } from 'react';
import { families, familyName, type Family } from '../world/build';
import {
  crestHue,
  crestOpen,
  dares,
  dareSlack,
  focusTask,
  goalMarks,
  goalsDone,
  goalState,
  marksOf,
  meritCommand,
  merits,
  milestones,
  openPage,
  openVerses,
  pageLimit,
  pathOpen,
  paths,
  setupText,
  strokeOpen,
  strokes,
  trial,
  trialState,
  verses,
  type Path,
} from '../world/merits';
import { meterSaid, profile, xpText } from '../world/progression';
import { distance, places } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { Meter } from './parts/Meter';
import { pressing } from './pending';
import { WorldCompare } from './WorldCompare';
import type { AdventureProps } from './WorldAdventure';

const tabs = ['Mục tiêu', 'Tự luyện', 'Trang ghi', 'Nét dấu'];
export function WorldMerits({ hero: h, frame, self, send, track, busy, sending }: AdventureProps) {
  const b = merits(h)!,
    rank = profile(h)!,
    v = useWords(h),
    marks = marksOf(h),
    goal = goalState(h)!;
  const t = useT('world');
  const [tab, set] = useState(
    (marks && !b.pages.some((p) => p.mark === marks)) || trialState(h)?.ready ? 'Trang ghi' : 'Mục tiêu',
  );
  const [verse, pick] = useState('0');
  const blank = openPage(h);
  const forge = frame.area === 'shore' && distance(self, places.forge) <= 12 && !frame.combat;
  // A set goes into use at the forge, so its card does not outlast a walk away from there.
  const about = (asked: string) => [
    ...[goal.index, goal.current?.path, b.spare, b.dare?.kind, h.active, blank],
    /^(spare:swap|wear:)/.test(asked) && forge,
  ];
  const [confirm, ask, sent] = useAsk(frame, about, busy);
  const act = (arg: string) => {
    sent();
    send('path:merit:' + arg);
  };
  const own = pressing(send, sending, 'path:merit:');
  const toForge = <Button onClick={() => track(frame.area === 'shore' ? 'forge' : 'ferry')}>Ghim lò rèn</Button>;
  /** Takes a set that was written down into use. The card says first what goes with the one that is worn. */
  const change = (arg: string, label: string, primary = false) => {
    if (!enabled(h, 'relics') && !primary) return <Button {...own(arg)}>{label}</Button>;
    if (confirm !== arg)
      return (
        <Button primary={primary} disabled={busy} onClick={() => (enabled(h, 'relics') ? ask(arg) : act(arg))}>
          {label}
        </Button>
      );
    const site = { area: frame.area, x: self.x, z: self.z };
    let shown: ReturnType<typeof previewOf>;
    try {
      shown = previewOf(h, (copy) => meritCommand(copy, site, arg, serverNow()));
    } catch (e) {
      return (
        <>
          <p className="world-unmet">{v(whyNot(e))}</p>
          <Button onClick={() => ask('')}>{t('common.back')}</Button>
        </>
      );
    }
    const { before, after } = shown;
    return (
      <>
        <WorldCompare before={before} after={after} />
        <Confirm label={t('relics.confirm')} busy={busy} onConfirm={() => act(arg)} onCancel={() => ask('')}>
          <p>{label}</p>
        </Confirm>
      </>
    );
  };
  const swap = () => b.spare && change('spare:swap', 'Đổi với bộ ' + (h.active + 1), true);
  const reuse = (arg: string) => forge && change(arg, 'Dùng lại cho bộ ' + (h.active + 1));
  const locked = (xp: number) => h.xp < xp && <p className="world-unmet">Mở ở {xpText(xp)} tu vi.</p>;
  const choices = (Object.keys(paths) as Path[]).filter((p) => pathOpen(h, p));
  const task = focusTask(h),
    road = trialState(h);
  const words = (
    <Choice
      label="Lời đề"
      className="choice--words"
      options={verses
        .slice(0, openVerses(b))
        .map(v)
        .map((name, i) => ({ name, value: String(i), content: name }))}
      value={verse}
      onChange={pick}
    />
  );
  return (
    <>
      <p className="settings__label">
        {goalsDone(b)}/6 mục tiêu · {marks} dấu · {b.pages.length + (b.trials?.length ?? 0)} trang
      </p>
      <Choice
        label="Dấu ghi công"
        className="choice--words"
        options={tabs.map((name) => ({ name, value: name, content: name }))}
        value={tab}
        onChange={(t) => {
          set(t);
          ask('');
        }}
      />
      {tab === 'Mục tiêu' && (
        <>
          <p>Sáu mục tiêu tùy chọn, làm một mình được, không hết hạn. Mỗi mục tiêu mở một lời đề, không tăng sức mạnh.</p>
          {goal.current ? (
            <>
              <h3 className="display">
                Mục tiêu {goal.index + 1}/6 · {paths[goal.current.path][0]}
              </h3>
              <Meter
                label="Mục tiêu"
                className="meter--thin"
                value={goal.done! / goal.need!}
                text={xpText(goal.done!) + ' / ' + xpText(goal.need!)}
              />
              <p>
                {xpText(goal.done!)}/{xpText(goal.need!)} {v(paths[goal.current.path][2])}
              </p>
              {goal.ready ? (
                <Button primary disabled={busy} onClick={() => act('claim')}>
                  Nhận lời đề
                </Button>
              ) : confirm.startsWith('goal:') ? (
                <Confirm
                  label={'Đổi sang ' + paths[confirm.slice(5) as Path][0]}
                  busy={busy}
                  onConfirm={() => act(confirm)}
                  onCancel={() => ask('')}
                >
                  <p>
                    Đổi đường sẽ đếm lại mục tiêu này từ đầu
                    {goal.done! > 0 &&
                      ', bỏ ' + xpText(goal.done!) + ' ' + v(paths[goal.current.path][2]) + ' đã tính'}
                    .
                  </p>
                </Confirm>
              ) : (
                <div className="world-row">
                  {choices
                    .filter((p) => p !== goal.current!.path)
                    .map((p) => (
                      <Button key={p} onClick={() => ask('goal:' + p)}>
                        Đổi sang {paths[p][0]}
                      </Button>
                    ))}
                </div>
              )}
            </>
          ) : goal.at === undefined ? (
            <p>Đã trọn sáu mục tiêu.</p>
          ) : goal.open ? (
            <>
              <h3 className="display">Chọn mục tiêu {goal.index + 1}/6</h3>
              {choices.map((p) => (
                <div key={p} className="world-recipe">
                  <p>
                    {paths[p][1]} {v(paths[p][2])} tính từ lúc chọn
                  </p>
                  <Button {...own('goal:' + p)}>{paths[p][0]}</Button>
                </div>
              ))}
            </>
          ) : (
            <p className="world-unmet">
              Mục tiêu {goal.index + 1}/6 mở ở {xpText(goal.at)} tu vi, còn {xpText(goal.at - h.xp)}.
            </p>
          )}
          {goalMarks.map((xp, i) => (
            <div key={xp} className="world-row world-recipe world-milestone">
              <span>
                {b.goals[i]?.done ? (
                  <Mark of="done" says="Đã xong" />
                ) : b.goals[i] ? (
                  <Mark of="full" says="Đang làm" />
                ) : (
                  <Mark of="hollow" says="Chưa mở" />
                )}{' '}
                {b.goals[i] ? paths[b.goals[i].path][0] : 'Mục tiêu ' + (i + 1)}
              </span>
              <span>{xpText(xp)}</span>
            </div>
          ))}
        </>
      )}
      {tab === 'Tự luyện' && (
        <>
          <h3 className="display">{v('Bài họ kiếm')}</h3>
          {locked(milestones.focus) || (
            <>
              <p>
                {task
                  ? v(task[1])
                  : b.focus
                    ? 'Đã trọn bài ' + v(familyName[b.focus])
                    : v('Ghim một họ để đích trên đường đi theo họ ấy.')}
              </p>
              <div className="world-row">
                {families.map((f) => (
                  <Button key={f} aria-pressed={b.focus === f} {...own('focus:' + (b.focus === f ? 'off' : f))}>
                    {v(familyName[f])}
                  </Button>
                ))}
              </div>
            </>
          )}
          <h3 className="display">Phương án dự phòng</h3>
          {locked(milestones.spare) || (
            <>
              <p>
                {b.spare
                  ? setupText(h, b.spare)
                  : 'Lưu bộ đang mặc làm phương án thứ hai cho bộ ' + (h.active + 1) + '. Không thêm ô hay bộ thứ tư.'}
              </p>
              {!forge ? (
                toForge
              ) : confirm === 'spare:save' && b.spare ? (
                <Confirm label="Chép đè" busy={busy} onConfirm={() => act('spare:save')} onCancel={() => ask('')}>
                  <p>
                    Bộ {h.active + 1} thay phương án cũ · {setupText(h, b.spare)}.
                  </p>
                </Confirm>
              ) : confirm === 'spare:swap' ? (
                swap()
              ) : (
                <div className="world-row">
                  {swap()}
                  <Button disabled={busy} onClick={() => (b.spare ? ask('spare:save') : act('spare:save'))}>
                    Lưu bộ {h.active + 1}
                  </Button>
                </div>
              )}
            </>
          )}
          <h3 className="display">Thử thách cá nhân</h3>
          {locked(milestones.dare) || (
            <>
              {b.dare && (
                <>
                  <p>
                    {v(dares[b.dare.kind][0])}
                    {b.dare.family ? ' · ' + v(familyName[b.dare.family]) : ''} · {b.dare.count}/{dares[b.dare.kind][1]}
                    {b.dare.kind === 0 && ' · ' + v('họ kia') + ' ' + (b.dare.miss ?? 0) + '/' + dareSlack}
                  </p>
                  {confirm === 'dare:off' ? (
                    <Confirm
                      label="Bỏ thử thách"
                      busy={busy}
                      onConfirm={() => act('dare:off')}
                      onCancel={() => ask('')}
                    >
                      <p>Mất {b.dare.count} lượt đã đếm. Những lần đã qua vẫn còn.</p>
                    </Confirm>
                  ) : (
                    <Button disabled={busy} onClick={() => (b.dare!.count ? ask('dare:off') : act('dare:off'))}>
                      Bỏ thử thách
                    </Button>
                  )}
                </>
              )}
              {!b.dare &&
                dares.map(([name, , text], i) => (
                  <div key={name} className="world-recipe">
                    <p>
                      {v(name)} · Đã qua {xpText(b.won[i])} lần
                    </p>
                    <p>{v(text)}</p>
                    <div className="world-row">
                      {i === 0 ? (
                        families.map((f) => (
                          <Button key={f} {...own('dare:0:' + f)}>
                            {v(familyName[f])}
                          </Button>
                        ))
                      ) : (
                        <Button {...own('dare:' + i)}>Nhận thử thách</Button>
                      )}
                    </div>
                  </div>
                ))}
            </>
          )}
        </>
      )}
      {tab === 'Trang ghi' && (
        <>
          {!rank.final ? (
            <p>
              {v(
                'Sau Quy Chân, mỗi 3.000 tu vi để lại một dấu. Mỗi dấu giữ được một trang gồm bộ kiếm đang dùng và lời đề.',
              )}
            </p>
          ) : (
            <>
              <Meter label="Dấu kế" className="meter--thin" value={rank.ratio} text={v(meterSaid(rank))} />
              <p>
                Dấu {marks + 1} · còn {xpText(rank.remaining)} tu vi
              </p>
              {blank && (
                <>
                  <h3 className="display">Trang cho dấu {blank}</h3>
                  {words}
                  {confirm === 'page' ? (
                    <Confirm
                      label="Ghi trang"
                      busy={busy}
                      onConfirm={() => act('page:' + blank + ':' + verse)}
                      onCancel={() => ask('')}
                    >
                      <p>
                        Sổ đủ {pageLimit} trang. Trang dấu {Math.min(...b.pages.map((p) => p.mark))} sẽ nhường chỗ.
                      </p>
                    </Confirm>
                  ) : (
                    <Button
                      primary
                      disabled={busy}
                      onClick={() => (b.pages.length < pageLimit ? act('page:' + blank + ':' + verse) : ask('page'))}
                    >
                      Ghi trang
                    </Button>
                  )}
                </>
              )}
            </>
          )}
          {b.pages.map((p) => (
            <div key={p.mark} className="world-recipe">
              <p>
                Dấu {p.mark} · {new Date(p.at).toLocaleDateString('vi-VN')}
              </p>
              <p className="display-italic">{v(verses[p.verse])}</p>
              <p>{setupText(h, p)}</p>
              {reuse('wear:' + p.mark)}
            </div>
          ))}
          <h3 className="display">Trang chặng{road ? ' ' + road.step : ''}</h3>
          {h.xp < trial.from ? (
            locked(trial.from)
          ) : road ? (
            <>
              <p className={road.ready || road.fresh ? undefined : 'world-unmet'}>
                {road.ready
                  ? 'Đã thử đủ. Chọn một lời đề.'
                  : road.fresh
                    ? 'Bộ này chưa có ở hai trang trước.'
                    : v('Bộ này đã có ở hai trang trước. Đổi gốc, họ kiếm hoặc sở trường ở Kiếm phổ.')}
              </p>
              <Meter
                label="Thử bộ"
                className="meter--thin"
                value={road.done / trial.kills}
                text={road.done + ' / ' + trial.kills}
              />
              {road.ready ? (
                <>
                  {words}
                  <Button primary disabled={busy} onClick={() => act('trial:' + verse)}>
                    Ghi trang
                  </Button>
                </>
              ) : (
                <p>
                  {road.done}/{trial.kills} quái đánh tay
                </p>
              )}
            </>
          ) : (
            <p>
              {h.xp < trial.to
                ? 'Chặng này đã ghi. Mỗi ' + xpText(trial.every) + ' tu vi mở một chặng.'
                : v('Đã ghi trang cuối trước Quy Chân.')}
            </p>
          )}
          {b.trials?.map((p) => (
            <div key={p.mark} className="world-recipe">
              <p>
                Chặng {p.mark} · {new Date(p.at).toLocaleDateString('vi-VN')}
              </p>
              <p className="display-italic">{v(verses[p.verse])}</p>
              <p>{setupText(h, p)}</p>
              {reuse('wear:road:' + p.mark)}
            </div>
          ))}
          {b.pages.length + (b.trials?.length ?? 0) > 0 && !forge && toForge}
        </>
      )}
      {tab === 'Nét dấu' && (
        <>
          <p>Đổi màu và nét vòng dưới chân. Gỡ nét ở {v('Kiếm phổ')}, mục Nét mực.</p>
          {strokes.map(([name, color, kind, n], i) => (
            <div key={name} className="settings__line world-recipe">
              <span style={{ color }}>{name}</span>
              {strokeOpen(h, i) ? (
                <Button aria-pressed={h.style === 'stroke-' + i} {...own('style:stroke:' + i)}>
                  {h.style === 'stroke-' + i ? 'Đang dùng' : 'Dùng'}
                </Button>
              ) : (
                <span className="world-unmet">Cần {kind === 'goal' ? n + ' mục tiêu' : n + ' dấu'}</span>
              )}
            </div>
          ))}
          <h3 className="display">{v('Dấu theo họ')}</h3>
          {locked(milestones.crest) ||
            families.map((f: Family) => (
              <div key={f} className="settings__line world-recipe">
                <span style={{ color: crestHue[f] }}>{v(familyName[f])}</span>
                {crestOpen(h, f) ? (
                  <Button aria-pressed={h.style === 'crest-' + f} {...own('style:crest:' + f)}>
                    {h.style === 'crest-' + f ? 'Đang dùng' : 'Dùng'}
                  </Button>
                ) : (
                  <span className="world-unmet">Qua bài tại hình nhân</span>
                )}
              </div>
            ))}
        </>
      )}
    </>
  );
}
