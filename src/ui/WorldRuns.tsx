import { voiceOf } from '../world/voice';
import { useEffect, useState } from 'react';
import { serverNow } from '../net/world';
import type { Say } from '../i18n';
import { isLord } from '../world/lords';
import {
  allowed,
  doorsOf,
  duties,
  expeditions,
  fightAt,
  fights,
  isNext,
  nextDoor,
  omens,
  perils,
  roles,
  spoils,
  ticketFor,
  ticketHours,
  type Dungeon,
  type Fight,
  type Role,
} from '../world/runs';
import { origin, distance } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import type { AdventureProps } from './WorldAdventure';
import { useT } from '../i18n/useT';
import { Elsewhere } from './WorldHunts';

const Wish = ({ value, pick }: { value: Role; pick: (role: Role) => void }) => (
  <Choice<Role>
    label="Vai trò"
    className="choice--words"
    value={value}
    onChange={pick}
    options={(Object.keys(roles) as Role[]).map((value) => ({
      value,
      name: roles[value],
      content: roles[value],
    }))}
  />
);
/** What is told of a fight. The lords of the Tower came after the dictionaries, so theirs stands there. */
const nameOf = (t: Say, fight: Fight) => (isLord(fight) ? t(`lords.${fight}`) : fights[fight]);
const placeOf = (t: Say, kind: Dungeon) => (isLord(kind) ? t(`lords.${kind}Place`) : expeditions[kind].name);
const duty = (t: Say, fight: Fight, role: Role) =>
  isLord(fight) ? t(`lords.${fight}_${role}`) : duties[fight][role];
const peril = (t: Say, fight: Fight) => (isLord(fight) ? t(`lords.${fight}Peril`) : perils[fight]);
/** What the floor does in this fight. Most of them leave it alone. */
const Omen = ({ fight, t }: { fight: Fight; t: Say }) => {
  const text = isLord(fight) ? t(`lords.${fight}Omen`) : omens[fight];
  return text ? <p>{text}</p> : null;
};
const signals: Record<string, string> = { vi: 'Tiếng Việt', sign: 'Tín hiệu' };
const prize = (kind: Dungeon, step: number, hard: boolean) => {
  const { xp, ash } = spoils(kind, step, hard);
  return xp + ' tu vi · ' + ash + ' tro';
};
const clock = (s: number) => (s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút ' + (s % 60) + ' giây');
export function WorldRuns({ hero: h, frame: f, self, track, send, open, near, busy }: AdventureProps) {
  const v = voiceOf(h),
    t = useT('world');
  const b = h.journey!.runs!,
    run = f.run?.kind === 'hunt' ? undefined : f.run,
    q = f.lobby?.kind === 'hunt' ? undefined : f.lobby;
  const [kind, select] = useState<Dungeon>(q?.kind ?? nextDoor(h) ?? 'kiln');
  const [difficulty, mode] = useState('0'),
    [role, prefer] = useState<Role>('blade'),
    [lang, speak] = useState('vi');
  useEffect(() => {
    near?.(kind);
    return () => near?.();
  }, [kind]);
  const now = serverNow(),
    saved = ticketFor(h, kind, now),
    step = saved?.step ?? 0,
    hard = saved ? Number(saved.hard) : Number(difficulty);
  const spec = expeditions[kind];
  // The checkpoint, or the fight that would be left. Whatever changes takes the question back.
  const [asked, ask, sent] = useAsk(f, (what) => (what === 'leave' ? run?.boss : [what, step]), busy);
  const enter = (how: string) => send(['run', kind, hard, how, role, lang].join(':'));
  if ((f.run ?? f.lobby)?.kind === 'hunt') return <Elsewhere say={t('hunts.elsewhere')} t={t} open={() => open('hunts')} />;
  if (run)
    return (
      <>
        <p className="settings__label">
          {nameOf(t, fightAt(run.kind, run.step))} · {run.alive} người còn đứng
        </p>
        <p>{run.lord ? t(`lords.${run.lord.tip}`) : run.hint}</p>
        <Omen fight={fightAt(run.kind, run.step)} t={t} />
        {run.role && (
          <p>
            {roles[run.role]} · {v(duty(t, fightAt(run.kind, run.step), run.role))}
          </p>
        )}
        {asked === 'leave' ? (
          <Confirm
            label="Xác nhận rời ải"
            cancel="Đánh tiếp"
            busy={busy}
            onConfirm={() => {
              sent();
              send('run:leave');
            }}
            onCancel={() => ask('')}
          >
            <p>
              {t('lords.leave', { boss: nameOf(t, fightAt(run.kind, run.step)) })} {t(expeditions[run.kind].fights.length > 1 ? 'lords.leaveKept' : 'lords.leaveOn')}
            </p>
          </Confirm>
        ) : (
          <Button disabled={busy} onClick={() => ask('leave')}>
            Rời ải
          </Button>
        )}
        {run.role && h.journey!.friends && <Button onClick={() => open('community')}>Chặn hoặc báo cáo</Button>}
      </>
    );
  if (q)
    return (
      <>
        <p className="settings__label">
          {placeOf(t, q.kind)} · {q.hard ? 'Hiểm' : 'Truyện'} · Ải {q.step + 1}
        </p>
        <p>
          {q.waited !== undefined
            ? 'Đang tìm người · Đã chờ ' + clock(q.waited)
            : (q.search ? 'Tìm thêm người' : 'Chờ sẵn sàng') + ' · ' + q.left + ' giây'}{' '}
          · {signals[q.language]}
        </p>
        {q.waited !== undefined && <p>Cứ đợi ở Bến Đèn, có người cùng ải sẽ vào nhóm này.</p>}
        {q.apart && (
          <p>
            Bên {signals[q.language === 'vi' ? 'sign' : 'vi']} cũng có người tìm ải này. Muốn gặp họ, rời hàng chờ rồi
            đổi ngôn ngữ.
          </p>
        )}
        {q.names.map((name, i) => (
          <p key={i}>
            <Mark of={q.ready[i] ? 'full' : 'hollow'} says={q.ready[i] ? 'Sẵn sàng' : 'Chưa sẵn sàng'} /> {name} ·{' '}
            {roles[q.roles[i]]}
            {i === 0 ? ' · Trưởng nhóm' : ''}
            {q.mine === i ? ' · Bạn' : ''}
          </p>
        ))}
        <Wish value={q.roles[q.mine]} pick={(k) => send('run:role:' + k)} />
        <p>{v(duty(t, fightAt(q.kind, q.step), q.roles[q.mine]))}</p>
        <Omen fight={fightAt(q.kind, q.step)} t={t} />
        {q.hard && <p>Hiểm · {peril(t, fightAt(q.kind, q.step))}</p>}
        {!isNext(h, q, now) && <p>Bạn vào giúp. Thắng vẫn được trả công, tiến độ của bạn giữ nguyên.</p>}
        <p>Miễn phí. Thắng ải có công được {prize(q.kind, q.step, q.hard)} mỗi người.</p>
        {q.search
          ? q.mine === 0 && (
              <Button primary disabled={busy} onClick={() => send('run:seal')}>
                Chốt nhóm
              </Button>
            )
          : !q.ready[q.mine] && (
              <Button primary disabled={busy} onClick={() => send('run:ready')}>
                Sẵn sàng
              </Button>
            )}
        <Button disabled={busy} onClick={() => send('run:leave')}>
          Rời hàng chờ
        </Button>
      </>
    );
  const need = allowed(h, kind),
    locked = busy || f.combat;
  return (
    <>
      <Choice<Dungeon>
        label="Phụ bản"
        className="choice--words"
        options={doorsOf(h).map((value) => ({
          value,
          name: placeOf(t, value),
          content: placeOf(t, value),
        }))}
        value={kind}
        onChange={select}
      />
      <p className="settings__label">
        {nameOf(t, spec.fights[step])} · Ải {step + 1}/{spec.fights.length}
      </p>
      {spec.fights.length > 1 && <p>{spec.fights.map((fight) => nameOf(t, fight)).join(' · ')}</p>}
      <p>
        1–4 người · {spec.minutes} phút · Miễn phí · {b.clears[kind] ?? 0} lần vượt
      </p>
      {saved ? (
        <p>
          Điểm lưu bản {hard ? 'Hiểm' : 'Truyện'} · còn {Math.ceil((saved.expires - now) / 3600000)} giờ
        </p>
      ) : (
        <Choice
          label="Độ khó"
          className="choice--words"
          options={[
            { value: '0', name: 'Truyện', content: 'Truyện' },
            { value: '1', name: 'Hiểm', content: 'Hiểm' },
          ]}
          value={difficulty}
          onChange={mode}
        />
      )}
      <Omen fight={fightAt(kind, step)} t={t} />
      {!!hard && <p>Hiểm · {peril(t, fightAt(kind, step))}</p>}
      {isLord(kind) ? (
        <p>{t('lords.earn', spoils(kind, step, !!hard))}</p>
      ) : (
        <p>
          {t('lords.kept', { n: ticketHours })} Giải thế, đỡ đòn hoặc {v('chém lõi')} đều đặn suốt trận để nhận{' '}
          {prize(kind, step, !!hard)} ở ải này.
        </p>
      )}
      {need ? (
        <p className="world-unmet">{isLord(kind) ? t(`lords.${kind}Entry`) : need} để mở cửa.</p>
      ) : f.area !== 'shore' || distance(self, origin) >= 18 ? (
        <>
          <p className="world-unmet">Tập hợp tại Bến Đèn.</p>
          <Button onClick={() => track(f.area === 'shore' ? 'dock' : 'ferry')}>Chỉ đường</Button>
        </>
      ) : (
        <>
          {f.combat && <p className="world-unmet">Đang giao tranh</p>}
          <Button primary disabled={locked} onClick={() => enter('solo')}>
            {saved ? 'Tiếp tục một mình' : 'Vào một mình'}
          </Button>
          <p className="settings__label">Đồng hành · Vai trò mong muốn</p>
          <Wish value={role} pick={prefer} />
          <Choice
            label="Ngôn ngữ"
            className="choice--words"
            value={lang}
            onChange={speak}
            options={Object.entries(signals).map(([value, name]) => ({ value, name, content: name }))}
          />
          <div className="world-row">
            <Button disabled={locked} onClick={() => enter('party')}>
              Mời đội hiện tại
            </Button>
            <Button disabled={locked} onClick={() => enter('seek')}>
              Tìm người cùng ải
            </Button>
          </div>
          {saved && <p>Bạn cùng tổ chưa tới ải này vẫn vào giúp được.</p>}
          {!saved ? null : asked === kind ? (
            <Confirm
              label="Bỏ điểm lưu"
              cancel="Giữ lại"
              busy={busy}
              onConfirm={() => {
                sent();
                send('run:drop:' + kind);
              }}
              onCancel={() => ask('')}
            >
              <p>
                Mất {step} ải đã vượt, đánh lại từ {nameOf(t, spec.fights[0])} và chọn lại độ khó. Tu vi và tro đã nhận vẫn còn.
              </p>
            </Confirm>
          ) : (
            <Button disabled={locked} onClick={() => ask(kind)}>
              Bỏ điểm lưu
            </Button>
          )}
        </>
      )}
      {b.medals.length > 0 && <p>{b.medals.join(' · ')}</p>}
    </>
  );
}
