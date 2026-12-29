import { voiceOf } from '../world/voice';
import { useState } from 'react';
import { languageOf } from '../i18n';
import { written } from '../i18n/phrase';
import { useT } from '../i18n/useT';
import { families, familyName, type Family, type Hero } from '../world/build';
import { callingOf } from '../world/callings';
import { standing, trialTime } from '../world/community';
import { remaining } from '../world/market';
import { ringCenter, ringRadius, signed } from '../world/versus';
import { enabled } from '../world/journey';
import { distance } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { atDock, ToDock } from './parts/Dock';
import { serverNow } from '../net/world';
import { useMediaQuery } from './hooks';
import { Pager, useDirectory, useHall } from './WorldCommunity';
import type { AdventureProps } from './WorldAdventure';

const tabs = ['Tỉ thí', 'Chiến bang', 'Kết quả'];
type Chosen<T> = { value: T; onChange: (value: T) => void };
export function BladeChoice({ hero, value, onChange }: Chosen<Family> & { hero: Hero }) {
  const t = useT('world'),
    say = voiceOf(hero);
  return (
    <Choice<Family>
      label={t(`arena.${callingOf(hero)}Family`)}
      className="choice--words"
      options={families.map((family) => ({ value: family, name: say(familyName[family]), content: say(familyName[family]) }))}
      value={value}
      onChange={onChange}
    />
  );
}
/** Everybody's own strength, or the same numbers for both. */
export function StrengthChoice({ value, onChange }: Chosen<boolean>) {
  const t = useT('world');
  return (
    <Choice
      label={t('arena.strength')}
      className="choice--words"
      options={(['own', 'even'] as const).map((kind) => ({ value: kind, name: t(`arena.${kind}`), content: t(`arena.${kind}`) }))}
      value={value ? 'even' : 'own'}
      onChange={(kind) => onChange(kind === 'even')}
    />
  );
}
export function WorldVersus({ hero: h, self, frame: f, send, track, hall: v, busy, tab: first = '' }: AdventureProps) {
  const d = f.duel,
    q = f.challenge,
    book = h.journey!.record!,
    chat = useHall(send, !d),
    directory = useDirectory(chat, v?.look.find);
  const [tab, set] = useState(tabs.includes(first) ? first : tabs[0]),
    [family, choose] = useState<Family>('slash'),
    [even, equal] = useState(false),
    [delay, select] = useState('5');
  const t = useT('world');
  const here = atDock(f, self) && !f.combat && !f.dead;
  const [asked, ask, sent] = useAsk(f, (id) => [d?.id, d?.rest, v?.war?.id, id === 'cancel' && here], busy);
  // Kept with the result only, to see later whether one way of playing has it harder.
  const device = useMediaQuery('(pointer: coarse)') ? ':touch' : ':desk';
  const now = serverNow(),
    say = voiceOf(h);
  const at = f.area === 'lake' && distance(self, ringCenter) <= ringRadius;
  const g = v?.guild,
    w = v?.war,
    own = g?.members.find((m) => m.id === self.id),
    side = g && w?.guilds[1] === g.id ? 1 : 0,
    // Three days in the guild, and no recruit any more. Somebody put back to recruit begins another three days.
    settled = own ? own.since + trialTime : 0,
    trial = own && !own.rank ? (own.trial ?? 0) : 0,
    left = Math.max(settled, trial) - now,
    staff = (h.journey!.friends?.guild?.rank ?? 0) >= 2;
  const war = (arg: string) => chat('war:' + arg);
  const late = q?.waiting?.filter((name) => name !== h.name) ?? [];
  const absent = [
    late.length ? 'Chờ ' + late.join(', ') + ' xác nhận' : '',
    q?.away ? q.away + ' người chưa tới Bến Đèn' : '',
  ].filter(Boolean);
  const blade = <BladeChoice hero={h} value={family} onChange={choose} />;
  // The ring is a door into the arena where that is open, and there both can agree on equal strength.
  const arms = (q?.arena && even ? ':even' : '') + device;
  const might = (p: { might?: number }) => p.might !== undefined && t('glossary.power') + ' ' + written(languageOf('world'), p.might);
  const order = (label: string, cmd: string) => (
    <Button disabled={busy || !here} onClick={() => war(cmd)}>
      {label}
    </Button>
  );
  const quit = () => {
    send('vs:leave');
    track(f.area === 'lake' ? 'contest' : 'dock');
  };
  if (d)
    return (
      <>
        <p>
          {d.war ? 'Giữ đèn' : 'Tỉ thí'} · {d.left} giây · {d.score.join(' – ')}
        </p>
        {d.rest && (
          <>
            <p className="settings__label">Nghỉ giữa hiệp · Hiệp hai sau {d.count} giây</p>
            {d.rest.gone && (
              <p className="world-unmet">
                {d.rest.gone} đã rời trận. Không có người thay trước hiệp hai là thua.
              </p>
            )}
            {d.rest.bench &&
              (asked === 'yield' ? (
                <Confirm
                  label="Xác nhận nhường chỗ"
                  onConfirm={() => {
                    ask('');
                    send('vs:yield');
                  }}
                  onCancel={() => ask('')}
                >
                  <p>{d.rest.bench} đánh hiệp hai thay bạn. Bạn vẫn nhận kết quả của đội.</p>
                </Confirm>
              ) : (
                <Button onClick={() => ask('yield')}>Nhường chỗ cho {d.rest.bench}</Button>
              ))}
          </>
        )}
        <p>
          {d.war
            ? 'Một người bỏ cuộc là cả đội thua. Người bỏ cuộc không được nhận huy hiệu.'
            : 'Rút khỏi bãi khi đang đấu sẽ không được nhận huy hiệu.'}{' '}
          Không rơi vật phẩm hoặc tu vi.
        </p>
        {asked === 'leave' ? (
          <Confirm label="Xác nhận bỏ cuộc" cancel="Đánh tiếp" onConfirm={quit} onCancel={() => ask('')}>
            <p>{d.war ? 'Cả đội thua ngay.' : 'Trận này tính là thua.'}</p>
          </Confirm>
        ) : d.count && !d.rest ? (
          <Button onClick={quit}>Hủy giao đấu</Button>
        ) : (
          <Button onClick={() => ask('leave')}>Bỏ cuộc</Button>
        )}
      </>
    );
  return (
    <>
      <Choice
        label="Tranh đèn"
        className="choice--words"
        options={tabs.map((name) => ({ value: name, name, content: name }))}
        value={tab}
        onChange={set}
      />
      <p className="settings__label">
        {book.count} trận · {book.medals} huy hiệu
      </p>
      {tab === 'Tỉ thí' && (
        <>
          <p>
            Bờ tây Băng Hồ · Chỉ hai người nhận lời mới bị đánh. Đếm 5 giây trước khi vào trận. Ra ngoài vòng là bỏ cuộc.
          </p>
          {q?.arena ? (
            <p>
              {t('arena.ring')} {t(even ? 'arena.evenText' : 'arena.ownText')} {enabled(h, 'relics') && t('arena.relicsText')}
            </p>
          ) : (
            <p>
              Cùng 300 sinh lực. {say('Chém khi đòn sắp tới để đỡ. Họ kiếm quyết định phi kiếm.')} Trang bị, võ cảnh và sở
              trường không cộng lực.
            </p>
          )}
          {!h.linked ? (
            <p className="world-unmet">Liên kết tài khoản trong Nhật ký để đăng ký.</p>
          ) : !at ? (
            <Button onClick={() => track(f.area === 'lake' ? 'contest' : 'ferry')}>Chỉ đường tới bãi</Button>
          ) : book.protection > now ? (
            <p className="world-unmet">Có thể đăng ký sau {Math.ceil((book.protection - now) / 1000)} giây</p>
          ) : (
            <>
              {blade}
              {q?.from && (
                <>
                  {q.arena ? (
                    <p>
                      {t(q.from.even ? 'arena.asksEven' : 'arena.asks', { name: q.from.name })}
                      {!q.from.even && <> · {might(q.from)}</>}
                    </p>
                  ) : (
                    <p>{q.from.name} mời giao đấu</p>
                  )}
                  <Button primary onClick={() => send('vs:accept:' + family + ':' + q.from!.id + device)}>
                    Nhận lời tỉ thí
                  </Button>
                </>
              )}
              {q?.out && <p>Chờ {q.out} xác nhận</p>}
              {(q?.flag || q?.out || q?.from) && (
                <Button onClick={() => send('vs:leave')}>{q.flag ? 'Tắt cờ' : 'Hủy lời mời'}</Button>
              )}
              {!(q?.out || q?.from || (q?.flag && !q.arena)) && (
                <>
                  {q?.arena && <StrengthChoice value={even} onChange={equal} />}
                  {!q?.flag && <Button onClick={() => send('vs:open:' + family + arms)}>Bật cờ · Tìm đối thủ</Button>}
                  {q?.peers.map((p) => (
                    <div key={p.id} className="world-row">
                      <Button onClick={() => send('vs:invite:' + family + ':' + p.id + arms)}>Thách đấu {p.name}</Button>
                      {q.arena && <span>{might(p)}</span>}
                      {p.flag && <span>{t('arena.flying', { kind: t(`arena.${p.flag}`) })}</span>}
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </>
      )}
      {tab === 'Chiến bang' && (
        <>
          <p>
            Hai người mỗi bang, thêm một người thay. Hai hiệp năm phút, nghỉ 30 giây. Mỗi 10 giây ghi 1 điểm cho mỗi đèn
            giữ riêng. Hết giờ nếu hòa, tranh đèn giữa thêm 1 phút.
          </p>
          {!g ? (
            <p className="world-unmet">Hãy gia nhập bang tại Nhà đèn rồi về Bến Đèn.</p>
          ) : (
            <>
              <p className="settings__label">
                {g.name} · {g.flags} cờ
              </p>
              {!here && (w ? now <= w.at + 90000 || q?.sub?.ready === false : staff && !g.closing) && (
                <ToDock what="Hẹn giờ và giữ đèn" {...{ frame: f, track }} />
              )}
              {w ? (
                <>
                  <p>
                    {w.names.join(' – ')} · {new Date(w.at).toLocaleString('vi-VN')}
                  </p>
                  <p>
                    Đã đăng ký {w.squads[0].length}/2 và {w.squads[1].length}/2 · Người thay{' '}
                    {w.subs?.filter(Boolean).length ?? 0}/2{q?.ready !== undefined && ` · Sẵn sàng ${q.ready}/4`}
                  </p>
                  {w.at > now ? (
                    <>
                      {staff && side === 1 && !w.confirmed && order('Nhận lịch đấu', 'accept:' + w.id)}
                      {w.confirmed &&
                        (signed(w).includes(self.id) ? (
                          <>
                            {w.subs?.[side] === self.id && <p>Bạn là người thay. Khi trận mở, đứng chờ tại Bến Đèn.</p>}
                            {order('Rút đăng ký', 'withdraw:' + w.id)}
                          </>
                        ) : left > 0 || !own || !standing(own, now) ? (
                          <p className="world-unmet">
                            {trial > settled
                              ? `Tân binh chưa được giữ đèn · Còn ${remaining(left)}, hoặc phó bang nhận làm thành viên`
                              : 'Ở bang đủ 72 giờ mới giữ đèn · Còn ' + remaining(left)}
                          </p>
                        ) : (
                          <div className="world-row">
                            {w.squads[side].length < 2 && order('Đăng ký thi đấu', 'sign:' + w.id)}
                            {!w.subs?.[side] && order('Đăng ký thay người', 'sub:' + w.id)}
                          </div>
                        ))}
                      {staff &&
                        (asked === 'cancel' ? (
                          <Confirm
                            label="Xác nhận hủy lịch"
                            busy={busy}
                            onConfirm={() => {
                              sent();
                              war('cancel:' + w.id);
                            }}
                            onCancel={() => ask('')}
                          >
                            <p>Hai bang mất lịch này cùng danh sách đã đăng ký.</p>
                          </Confirm>
                        ) : (
                          <Button disabled={busy || !here} onClick={() => ask('cancel')}>
                            Hủy lịch đấu
                          </Button>
                        ))}
                    </>
                  ) : q?.sub ? (
                    <>
                      <p>
                        {q.sub.left ? 'Nghỉ giữa hiệp sau ' + q.sub.left + ' giây' : 'Đang nghỉ giữa hiệp'} · Người thay
                        vào khi đội thiếu người hoặc có người nhường chỗ.
                      </p>
                      {q.sub.ready ? (
                        <>
                          <p>Đang chờ vào sân. Đứng trong Bến Đèn.</p>
                          <Button onClick={() => send('vs:leave')}>Thôi chờ</Button>
                        </>
                      ) : (
                        <>
                          {blade}
                          <Button disabled={!here} onClick={() => send('vs:sub:' + family + device)}>
                            Đứng chờ thay người
                          </Button>
                        </>
                      )}
                    </>
                  ) : now > w.at + 90000 ? (
                    <p>Đã hết giờ tập hợp. Trận đang diễn ra, hoặc lịch sẽ tự hủy sau ít giây.</p>
                  ) : w.subs?.[side] === self.id ? (
                    <p>Chờ bốn người mở trận. Người thay đứng tại Bến Đèn.</p>
                  ) : (
                    <>
                      {blade}
                      <p>Tập hợp trong vòng 90 giây sau giờ hẹn.</p>
                      {!!absent.length && <p>{absent.join(' · ')}</p>}
                      {q?.flag ? (
                        <Button onClick={() => send('vs:leave')}>Rút xác nhận</Button>
                      ) : (
                        <Button disabled={!here} onClick={() => send('vs:war:' + family + device)}>
                          Sẵn sàng giữ đèn
                        </Button>
                      )}
                    </>
                  )}
                </>
              ) : g.closing ? (
                <p className="world-unmet">Bang đang chờ giải tán nên không hẹn được trận mới.</p>
              ) : staff ? (
                <>
                  <p>Hẹn sau</p>
                  <Choice
                    label="Giờ hẹn"
                    className="choice--words"
                    options={['5', '15', '60'].map((value) => ({ value, name: value + ' phút', content: value + ' phút' }))}
                    value={delay}
                    onChange={select}
                  />
                  {directory.field}
                  {v.directory
                    .filter((a) => a.id !== g.id && !a.closed)
                    .map((a) => (
                      <Button key={a.id} disabled={busy || !here} onClick={() => war('invite:' + a.id + ':' + delay)}>
                        Hẹn {a.name}
                      </Button>
                    ))}
                  <Pager at={v.guildPage} go={directory.turn} />
                </>
              ) : (
                <p>Chờ phó bang đăng lịch.</p>
              )}
            </>
          )}
          <Button onClick={() => chat('read')}>Cập nhật lịch</Button>
        </>
      )}
      {tab === 'Kết quả' && <Results {...{ hero: h, frame: f, chat, busy }} />}
    </>
  );
}

const when = (at: number) => new Date(at).toLocaleString(languageOf('world'), { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' });
/** The last matches, and whom to block or report over one of them. */
export function Results({
  hero,
  frame,
  chat,
  busy,
}: Pick<AdventureProps, 'hero' | 'frame' | 'busy'> & { chat: (order: string) => void }) {
  const t = useT('world'),
    { last } = hero.journey!.record!,
    blocks = hero.journey!.friends?.blocks ?? [];
  const [asked, ask, sent] = useAsk(frame, undefined, busy);
  if (!last.length) return <p className="hub-soft">{t('arena.noMatches')}</p>;
  return (
    <ul className="hub-matches">
      {last.map((m) => (
        <li key={m.id}>
          <p>{m.summary}</p>
          <small>
            {when(m.at)}, {t('arena.matchId', { id: m.id.slice(0, 8) })}
          </small>
          {[m.opponent, ...(m.others ?? [])].map((p) => (
            <div key={p.id}>
              <div className="world-row">
                <b>{p.name}</b>
                {blocks.some((b) => b.id === p.id) ? (
                  <span className="hub-soft">{t('arena.blocked')}</span>
                ) : (
                  <Button disabled={busy} onClick={() => chat('safe:block:' + p.id)}>
                    {t('arena.block')}
                  </Button>
                )}
                {asked !== m.id + p.id && <Button onClick={() => ask(m.id + p.id)}>{t('arena.report')}</Button>}
              </div>
              {asked === m.id + p.id && (
                <Confirm
                  label={t('arena.reportSure')}
                  busy={busy}
                  onConfirm={() => {
                    sent();
                    chat('safe:report:' + p.id + ':1:' + m.id.slice(0, 22));
                  }}
                  onCancel={() => ask('')}
                >
                  <p>{t('arena.reportAsk', { name: p.name })}</p>
                </Confirm>
              )}
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}
