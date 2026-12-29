import { callingOf, craftsmen } from '../world/callings';
import { say, type Word } from '../world/say';
import { useWords, whyNot } from './words';
import { Fragment, useEffect, useState } from 'react';
import {
  canTry,
  canWork,
  capacity,
  decorations,
  deposits,
  engravings,
  gearNames,
  jobGrades,
  jobs,
  knownPatterns,
  lineOf,
  linePrice,
  lot,
  nodesAt,
  orderSkill,
  patternPrice,
  patterns,
  quality,
  restOf,
  shelvedBy,
  slotOf,
  stock,
  tariff,
  techniques,
  total,
  upgrade,
  usedBy,
  wideHelps,
  work,
  type Decor,
  type Item,
  type Material,
} from '../world/workshop';
import { resolveHero, strength, type Hero } from '../world/build';
import { enabled } from '../world/journey';
import { orderPoints } from '../world/market';
import { hasStature } from '../world/progression';
import { distance, marks, places } from '../world/shore';
import { serverNow } from '../net/world';
import { useT } from '../i18n/useT';
import { Button } from './parts/Button';
import { figure, losses } from '../world/compare';
import { WorldCompare } from './WorldCompare';
import { Choice } from './parts/Choice';
import { Confirm } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { engravingName, wishFor } from './trial';
import type { AdventureProps } from './WorldAdventure';

const options = (words: string[]) => words.map((value) => ({ value, name: value, content: value }));
const describe = (h: Hero) => {
  const { power, tempo, max } = resolveHero(h);
  // Beside Lực chiến with its thousands, a dot can no longer stand for the decimal comma.
  return hasStature(h)
    ? 'Lực ' + figure(power) + ' · Tốc ' + figure(tempo) + ' · ' + max + ' HP · Lực chiến ' + figure(strength(h).total)
    : 'Lực ' + power.toFixed(1) + ' · Tốc ' + tempo.toFixed(1) + ' · ' + max + ' HP';
};
const linePrices = { free: 'miễn phí', paper: '1 bản khắc', ash: '30 tro' };
const names = Object.keys(stock) as Material[];
type Offer = { cmd: string; name: string; rev: number };
const turns = (from: number, to: number) => (
  <>
    {figure(from)} <Mark of="next" says="thành" /> {figure(to)}
  </>
);
export function WorldWorkshop({
  hero: h,
  frame,
  self,
  track,
  send,
  busy,
  jobsFirst = false,
  tab: first = '',
}: AdventureProps & { jobsFirst?: boolean }) {
  const t = useT('world');
  const b = h.journey!.bench!,
    v = useWords(h),
    /** Whether every change is shown on the card first. */
    carded = frame.areaPreview || enabled(h, 'relics');
  const model = (it: Item) =>
    v(gearNames[it.model]) + ' +' + it.level + (it.id === it.model ? '' : ' · ' + it.id.slice(1));
  // The marks are drawn on the blade, so nobody sees them on a hand wrap or a brush.
  const sword = callingOf(h) === 'sword';
  const shown = (k: Decor) => (k === 'mold' && !sword ? 'Chỉ hiện trên kiếm +9 của ' + craftsmen.sword.name + '.' : decorations[k]);
  const on = enabled(h, 'jobs');
  const [tab, setTab] = useState(first === 'materials' ? 'Vật liệu' : jobsFirst && on ? 'Nghề' : 'Rèn');
  const [chosen, choose] = useState(b.refs[h.active].weapon?.id ?? '');
  const [offer, ask] = useState<Offer>();
  const [count, size] = useState('1');
  const [selected, select] = useState(jobs[first.startsWith('trade') ? +first.slice(5) : (b.pin ?? 0)]);
  const [wrong, tryAgain] = useState(false);
  const idx = jobs.indexOf(selected);
  const can = canWork(h),
    ready = frame.area === 'shore' && distance(self, places.forge) <= 12 && !frame.combat;
  const now = serverNow(),
    here = { area: frame.area, areaPreview: frame.areaPreview, winter: frame.winter, iceOpen: frame.iceOpen, x: self.x, z: self.z },
    node = nodesAt(here);
  const usable = ready && can;
  const n = Number(count);
  const act = (arg: string) => send('path:shop:' + arg + '@' + tariff);
  useEffect(() => {
    if (offer && (h.version !== offer.rev || frame.combat || frame.dead || !ready)) ask(undefined);
  }, [offer, h.version, ready, frame.combat, frame.dead]);
  const offerFor = (cmd: string, name: string) => (
    <Button key={cmd} onClick={() => ask({ cmd, name, rev: h.version })}>
      {name}
    </Button>
  );
  /** Costs nothing and can be taken back, so it is not asked about. */
  const free = (cmd: string, name: string) => (
    <Button key={cmd} disabled={busy} onClick={() => act(cmd)}>
      {name}
    </Button>
  );
  const pointing = (id: string, label: string) => <Button onClick={() => track(id)}>Ghim {label}</Button>;
  const quantity = (
    <Choice className="choice--words" label="Số lượng" value={count} onChange={size} options={options(['1', '5', '10'])} />
  );
  const wideNote = (
    <p>{v('Lưỡi rộng chỉ đổi nhát quét của Đột phá II.')}{wideHelps(h) ? '' : ' Chưa có tác dụng với bộ này.'}</p>
  );
  const inventory = (
    <p>
      {figure(h.ash)} tro · {figure(b.issued - b.spent)} tinh thạch · {figure(total(b, 'blank'))} phôi
    </p>
  );
  if (offer && offer.rev === h.version && usable) {
    const copy = structuredClone(h),
      next = copy.journey!.bench!;
    let result: Word = '',
      error: Word = '',
      trial: Hero | undefined;
    try {
      result = work(copy, here, offer.cmd, now);
      // A piece that arrives is shown as if it were put on, because that is what it is for.
      const arrived = enabled(h, 'relics') && next.items.find((x) => !b.items.some((y) => y.id === x.id));
      if (arrived) work((trial = structuredClone(copy)), here, 'equip:' + arrived.id + ':' + arrived.revision, now);
    } catch (e) {
      error = whyNot(e);
    }
    const changes = names.filter((k) => total(b, k) !== total(next, k));
    const piece = /^decor:(\w+)/.exec(offer.cmd)?.[1] as Decor | undefined;
    return (
      <>
        <p className="settings__label">Lò rèn · Bộ {h.active + 1}</p>
        <h3 className="display">{offer.name}</h3>
        {error ? (
          <>
            <p className="world-unmet">{v(error)}</p>
            <Button onClick={() => ask(undefined)}>Quay lại</Button>
          </>
        ) : (
          <>
            <p>{v(result)}</p>
            {trial && <p>{t('relics.ifWorn', { n: h.active + 1 })}</p>}
            {carded ? (
              <WorldCompare before={h} after={trial ?? copy} workshop />
            ) : describe(h) !== describe(copy) && (
              <>
                <p>Trước · {describe(h)}</p>
                <p>Sau · {describe(copy)}</p>
                {hasStature(h) && !!losses(h, copy).length && <p className="world-alert">Mất {losses(h, copy).join(' · ')}</p>}
              </>
            )}
            {offer.cmd.endsWith(':wide') && wideNote}
            {piece && <p>{shown(piece)}</p>}
            <Confirm
              label="Xác nhận"
              busy={busy}
              onConfirm={() => {
                ask(undefined);
                act(offer.cmd);
              }}
              onCancel={() => ask(undefined)}
            >
              {offer.cmd.startsWith('melt') && <p>Tháo vĩnh viễn. Chỉ nhận lại một phôi khóa.</p>}
              {piece && <p>Món này không lấy lại được. Cất đi và bày lại miễn phí.</p>}
              <p>
                Tro {turns(h.ash, copy.ash)} · Tinh thạch {turns(b.issued - b.spent, next.issued - next.spent)}
              </p>
              {!!changes.length && (
                <p>
                  {changes.map((k, i) => (
                    <Fragment key={k}>
                      {i > 0 && ' · '}
                      {stock[k]} {turns(total(b, k), total(next, k))} ({lot(next, k).bound} khóa)
                    </Fragment>
                  ))}
                </p>
              )}
            </Confirm>
          </>
        )}
      </>
    );
  }
  const it = b.items.find((i) => i.id === chosen) ?? b.items[0];
  const pick = it && b.refs[h.active][slotOf(it.model)];
  const q = it && upgrade(h, it),
    id = it && it.id + ':' + it.revision;
  const worn = it ? usedBy(b, it.id) : [];
  const others = it ? shelvedBy(h, it.id).map((c) => craftsmen[c].name) : [];
  const slot = it && slotOf(it.model);
  const moulds = knownPatterns(h);
  const tempering = it && it.level >= 8 && (!b.proof || (it.level === 9 && !b.badges.includes(it.id)));
  const grade = b.grades[idx],
    skill = b.skill[idx],
    product = techniques[idx * 4].id;
  return (
    <>
      <p className="settings__label">
        Bộ {h.active + 1} · {b.items.length}/{capacity} món
      </p>
      {inventory}
      <Choice
        label="Xưởng"
        className="choice--words"
        value={tab}
        options={options(on ? ['Rèn', 'Nghề', 'Vật liệu'] : ['Rèn', 'Vật liệu'])}
        onChange={setTab}
      />
      {!can ? (
        <p className="world-unmet">{v('Cần 1.200 tu vi và ô kỹ năng II. Học tại Kiếm phổ.')}</p>
      ) : (
        !ready && (
          <div className="world-row">
            <p className="world-unmet">{frame.combat ? 'Đang giao tranh' : 'Chế tạo và đổi đồ tại lò rèn'}</p>
            {frame.area === 'shore' ? pointing('forge', 'lò rèn') : pointing('ferry', 'thuyền về bến')}
          </div>
        )
      )}
      {tab === 'Rèn' && (
        <>
          {!it ? (
            <p className="world-unmet">{v('Mở vũ khí hoặc bùa ở mục Trang bị của Kiếm phổ.')}</p>
          ) : (
            <>
              <div className="choice choice--words world-row" role="group" aria-label="Chọn món">
                {b.items.map((x) => (
                  <button
                    key={x.id}
                    className="choice__option"
                    aria-pressed={x.id === it.id}
                    onClick={() => {
                      choose(x.id);
                      tryAgain(false);
                    }}
                  >
                    {model(x)}
                  </button>
                ))}
              </div>
              <h3 className="display">
                {model(it)} · {quality(it.level)}
              </h3>
              <p>
                {worn.length
                  ? 'Đang dùng ở bộ ' + worn.map((i) => i + 1).join(', ')
                  : others.length
                    ? 'Đang dùng ở bộ của ' + others.join(', ')
                    : 'Trong kho'}
                {it.guarded ? ' · Đã bảo vệ' : ''}
              </p>
              <p>
                {describe(h)} ·{' '}
                {slot === 'weapon' ? 'Lực PvE +' + it.level * 0.5 + '%' : 'HP +' + it.level + '%'}
              </p>
              {it.level < 9 ? (
                <div className="world-recipe">
                  <p>
                    +{q.n} · {q.crystals} tinh thạch, {figure(q.ash)} tro, {q.blanks} phôi
                  </p>
                  {q.missing.length ? (
                    <p className="world-unmet">{v(q.missing)}</p>
                  ) : (
                    usable && offerFor('raise:' + id, 'Cường hóa +' + q.n)
                  )}
                </div>
              ) : (
                <>
                  <p>
                    {b.badges.includes(it.id)
                      ? v('Huy hiệu · Kiếm bất động')
                      : 'Đeo món này rồi đỡ chuẩn tại hình nhân để nhận dấu Huyền.'}
                  </p>
                  <p>
                    {v(
                      b.pure?.includes(it.id)
                        ? 'Huy hiệu · Kiếm vô trần · Nhát kết để lại nét mực riêng'
                        : 'Đeo món này rồi chọn Thử không trúng đòn tại hình nhân ' +
                            'để nhận Kiếm vô trần và nét mực riêng.',
                    )}
                  </p>
                </>
              )}
              {it.level >= 2 && !b.learned && usable && (
                <>
                  <p>Thợ Lâm · Muốn giữ nguyên thế đánh khi vừa lên Tinh, con khắc gì?</p>
                  {wrong && <p>Mỗi nét đều có đánh đổi. Thử lại.</p>}
                  <div className="world-row">
                    <Button onClick={() => tryAgain(true)}>{v('Lưỡi rộng')}</Button>
                    {free('lesson:blank', 'Để trống')}
                  </div>
                </>
              )}
              {tempering && (
                <p>{v('Mang món đang đeo đến hình nhân, chọn Luyện đỡ đòn rồi chém khi vòng đỏ khép.')}</p>
              )}
              {(tempering || (it.level === 9 && !b.pure?.includes(it.id))) &&
                frame.area === 'shore' &&
                pointing('dummy', 'hình nhân')}
              {it.level >= 3 && slot === 'weapon' && wideNote}
              {it.level >= 3 &&
                it.lines.map((tone, i) => {
                  const line = lineOf(slot),
                    next = tone === 'plain' ? line : 'plain',
                    using = pick?.id === it.id && pick.line === i;
                  return (
                    <div key={i} className="world-recipe">
                      <p>
                        Nét {i + 1} · {v(engravings[tone])}
                        {using ? ' · Đang dùng' : ''}
                      </p>
                      {tone === 'plain' && <p>{v(engravings[line])}</p>}
                      {tone === 'plain' && using && canTry(h, slot) && (
                        <>
                          <p>Thử trước 30 giây ở hình nhân. Chưa khắc, không tốn gì.</p>
                          {frame.area === 'shore' && (
                            <Button
                              onClick={() => {
                                wishFor(slot);
                                track('dummy');
                              }}
                            >
                              Thử {v(engravingName(slot))} ở hình nhân
                            </Button>
                          )}
                        </>
                      )}
                      {usable && (
                        <div className="world-row">
                          {offerFor(
                            'line:' + id + ':' + i + ':' + next,
                            (tone === 'plain' ? 'Khắc' : 'Bỏ nét') + ' · ' + linePrices[linePrice(b, it, i, next)],
                          )}
                          {pick?.id === it.id &&
                            !using &&
                            offerFor('switch:' + id + ':' + i, 'Dùng nét ' + (i + 1))}
                        </div>
                      )}
                    </div>
                  );
                })}
              {usable && (
                <div className="world-row">
                  {pick?.id !== it.id && offerFor('equip:' + id, 'Trang bị')}
                  {free('protect:' + id, it.guarded ? 'Bỏ bảo vệ' : 'Bảo vệ')}
                  {offerFor('copy:' + id, 'Rèn thêm · 3 phôi, 90 tro')}
                  {!it.guarded &&
                    !worn.length &&
                    !others.length &&
                    it.id !== it.model &&
                    offerFor('melt:' + id, 'Tháo món này')}
                </div>
              )}
            </>
          )}
          {b.waiting.map((x) => (
            <div key={x.id}>
              <p>Ngăn chờ · {model(x)}</p>
              {usable && (enabled(h, 'relics') ? offerFor : free)('take:' + x.id, 'Nhận vào kho')}
            </div>
          ))}
          {enabled(h, 'story') && (
            <div className="world-recipe">
              <p>
                {sword
                  ? 'Khuôn vân · Chỉ đổi vẻ ngoài của vũ khí. Ai ở gần cũng thấy.'
                  : 'Khuôn vân · Chỉ hiện trên kiếm của ' + craftsmen.sword.name + '.'}
              </p>
              {!moulds.length ? (
                <p className="world-unmet">Hoàn tất chương V để mở khuôn đầu tiên</p>
              ) : (
                can && (
                  <div className="world-row">
                    {moulds.map((k) =>
                      b.pattern === k
                        ? free('pattern:0', 'Gỡ ' + patterns[k - 1])
                        : free('pattern:' + k, 'Khắc ' + patterns[k - 1]),
                    )}
                    {usable &&
                      moulds.length === 1 &&
                      offerFor('mould', 'Học ' + patterns[2 - moulds[0]] + ' · ' + patternPrice + ' tro')}
                  </div>
                )
              )}
            </div>
          )}
          <p>
            Đã nhận {figure(b.issued)} tinh thạch · Đã dùng {figure(b.spent)}. Mỗi 100 tu vi sau 1.200 nhận một viên.
          </p>
        </>
      )}
      {tab === 'Nghề' && on && (
        <>
          <Choice label="Sổ nghề" className="choice--words" value={selected} options={options(jobs)} onChange={select} />
          <h3 className="display">
            {selected} · Bậc {grade + 1}
          </h3>
          <p>
            {skill} công · {b.orders[idx]} đơn đã giao
          </p>
          <div className="world-row">
            {can &&
              free('pin:' + (b.pin === idx ? 'off' : idx), b.pin === idx ? 'Bỏ ghim nghề' : 'Ghim nghề')}
            {usable &&
              offerFor(
                'order:' + idx + ':' + b.orders[idx],
                'Giao 3 ' + stock[product] + ' cho thợ · +' + orderSkill + ' công',
              )}
          </div>
          {deposits.map(
            (d, i) =>
              d.job === idx && (
                <div key={i} className="world-row">
                  <p>
                    {marks(d.area)[d.id].label} · {d.area === 'lake' ? 'Băng Hồ' : 'Bến Đèn'} ·{' '}
                    {restOf(b, i, now) ? v(say('field.timeLeft', { time: restOf(b, i, now) })) : 'Đến lượt'}
                    {h.journey!.wallet?.job && i >= orderPoints && ' · Chưa tính vào đơn thợ'}
                  </p>
                  {can && node === i && !frame.combat ? (
                    b.due[i] > now ? null : free('gather:' + i, 'Thu ' + stock[product])
                  ) : (
                    <Button onClick={() => track(d.area === frame.area ? d.id : 'ferry')}>
                      {d.area === frame.area ? 'Ghim điểm' : 'Tới thuyền'}
                    </Button>
                  )}
                </div>
              ),
          )}
          {grade < 3 && (
            <p>
              Bậc kế · {jobGrades[grade + 1]} công và nộp 1 {stock[techniques[idx * 4 + grade].id]} mẫu.
            </p>
          )}
          {usable &&
            grade < 3 &&
            skill >= jobGrades[grade + 1] &&
            offerFor('learn:' + idx + ':' + (grade + 1), 'Nộp mẫu học bậc ' + (grade + 2))}
          {quantity}
          {techniques.slice(idx * 4, idx * 4 + 4).map(({ id, cost }, i) => (
            <div className="world-recipe" key={id}>
              <p>
                {stock[id]}
                {i <= grade &&
                  (Object.keys(cost).length
                    ? ' · Cần ' +
                      Object.entries(cost)
                        .map(([k, v]) => v! * n + ' ' + stock[k as Material])
                        .join(' · ')
                    : ' · Thu ở bãi')}
              </p>
              {i > grade && <p className="world-unmet">Cần bậc {i + 1}</p>}
              {i <= grade &&
                usable &&
                !!Object.keys(cost).length &&
                offerFor('make:' + (idx * 4 + i) + ':' + n, 'Làm ' + n + ' ' + stock[id])}
            </div>
          ))}
        </>
      )}
      {tab === 'Vật liệu' && (
        <>
          <p>Thợ bán đồ khóa. Chế tạo dùng phần khóa trước, giữ riêng từng sản phẩm.</p>
          {quantity}
          {names
            .filter((k) => total(b, k) || ['blank', 'reed', 'ore'].includes(k))
            .map((k) => (
              <div className="world-recipe" key={k}>
                <p>
                  {stock[k]} · {total(b, k)} trong kho · {lot(b, k).bound} khóa
                </p>
                {usable &&
                  ['blank', 'reed', 'ore'].includes(k) &&
                  offerFor(
                    'buy:' + k + ':' + n,
                    'Mua ' + n + ' ' + stock[k] + ' · ' + (k === 'blank' ? 15 : 5) * n + ' tro',
                  )}
              </div>
            ))}
          {usable && b.items.some((x) => x.level === 9) && offerFor('exchange', 'Đổi 10 tinh thạch lấy một phôi khóa')}
          {on && (
            <>
              <h3 className="display">Đồ bày</h3>
              {(Object.keys(decorations) as Decor[]).map((k) => {
                const made = techniques.findIndex((t) => t.id === k),
                  set = b.decor?.[k];
                return (
                  <div className="world-recipe" key={k}>
                    <p>
                      {stock[k]}
                      {set === undefined ? '' : set ? ' · Đang bày' : ' · Đã cất'} · {shown(k)}
                    </p>
                    {set !== undefined ? (
                      can && free('decor:' + k + ':' + (1 - set), set ? 'Cất đi' : 'Bày lại')
                    ) : total(b, k) ? (
                      usable && offerFor('decor:' + k + ':1', 'Bày · Dùng 1 ' + stock[k])
                    ) : (
                      <p className="world-unmet">
                        Cần 1 {stock[k]} · {jobs[Math.floor(made / 4)]} bậc {(made % 4) + 1} làm được
                      </p>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </>
      )}
    </>
  );
}
