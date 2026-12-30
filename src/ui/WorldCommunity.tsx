import { useEffect, useState } from 'react';
import { useT } from '../i18n/useT';
import {
  complaints,
  crests,
  dayparts,
  dayOf,
  dyes,
  exhibits,
  greetings,
  helped,
  hoursText,
  lightPrices,
  notices,
  projects,
  projectGoal,
  ranks,
  shares,
  standing,
  type GuildListing,
  type Report,
} from '../world/community';
import { readSaid } from '../world/say';
import { guildRead, type Cut } from '../world/pages';
import { feeQuestions, refundReasons, remaining } from '../world/market';
import { display, memories } from '../world/heritage';
import { enabled } from '../world/journey';
import { lot } from '../world/workshop';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { atDock, ToDock } from './parts/Dock';
import { Opening } from './parts/Opening';
import { tap } from './parts/tap';
import { useWords } from './words';
import type { AdventureProps } from './WorldAdventure';
import { Lend } from './WorldLend';
import { BooksReport, ParcelCase } from './WorldParcel';
export function useHall(send: AdventureProps['send'], available = true) {
  useEffect(() => {
    if (available) send('hall:read');
  }, [available]);
  return (id: string) => send('hall:' + id);
}
export function Pager({ at, go }: { at: Cut; go: (page: number) => void }) {
  if (at.pages < 2) return null;
  return (
    <div className="world-row" role="group" aria-label="Trang">
      {at.page > 0 && <Button onClick={() => go(at.page - 1)}>Trước</Button>}
      <span className="settings__label">
        {at.page + 1}/{at.pages}
      </span>
      {at.page + 1 < at.pages && <Button onClick={() => go(at.page + 1)}>Sau</Button>}
    </div>
  );
}
/** Search and pages of the guild list. The server keeps the last page, so a refresh does not jump back. */
export function useDirectory(ask: (cmd: string) => void, saved = '') {
  const [typed, write] = useState<string>();
  const find = typed ?? saved;
  const search = (text: string) => ask(guildRead(0, text));
  const field = (
    <div className="world-row">
      <input
        className="world-field"
        placeholder="Tìm tên bang"
        aria-label="Tìm tên bang"
        value={find}
        maxLength={20}
        onChange={(e) => write(e.target.value.replace(/[^\p{L}\p{M}0-9 ]/gu, ''))}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') search(find);
        }}
      />
      <Button onClick={() => search(find)}>Tìm</Button>
      {find && (
        <Button
          onClick={() => {
            write('');
            search('');
          }}
        >
          Bỏ lọc
        </Button>
      )}
    </div>
  );
  return { field, turn: (page: number) => ask(guildRead(page, saved)) };
}
/** Parts of the day, any number of them, written down together. */
type HoursProps = { label: string; value?: number; busy?: boolean; save(n: number): void };
function Hours({ label, value = 0, busy, save }: HoursProps) {
  const [n, set] = useState(value);
  useEffect(() => set(value), [value]);
  return (
    <>
      <p className="settings__label">{label}</p>
      <div role="group" aria-label={label} className="choice choice--words">
        {dayparts.map(([name, span], i) => (
          <button
            key={name}
            type="button"
            className="choice__option"
            aria-label={name + ', ' + span + ' giờ'}
            aria-pressed={!!(n & (1 << i))}
            {...tap(() => set(n ^ (1 << i)))}
          >
            {name}
          </button>
        ))}
      </div>
      {n !== value && (
        <Button disabled={busy} onClick={() => save(n)}>
          Ghi giờ
        </Button>
      )}
    </>
  );
}
/** Lines of the history that show before somebody asks for the rest. */
const recent = 8;
export function WorldCommunity({ hero: h, hall: v, frame, send, self, track, busy, tab: first }: AdventureProps) {
  const t = useT('world'),
    words = useWords(h);
  const act = useHall(send);
  const directory = useDirectory(act, v?.look.find);
  const [tab, set] = useState(first ?? (frame.run ? 'Quanh đây' : 'Bang hội')),
    [name, write] = useState(''),
    [crest, pick] = useState('0'),
    [member, detail] = useState(''),
    [whole, unroll] = useState(false);
  const s = h.journey!.friends!,
    g = v?.guild,
    chief = g?.members.find((m) => m.id === g.owner),
    rank = s.guild?.rank ?? -1,
    shelf = display(h),
    own = g?.members.find((m) => m.id === self.id),
    blanks = h.journey!.bench ? lot(h.journey!.bench, 'blank').bound : 0,
    full = !!own && standing(own, v!.at) > 0,
    /** The keepsake at his own dock, while the guild shows another one of his or none. */
    gift = shelf !== undefined && own?.display !== memories[shelf][0] && enabled(h, 'home') ? memories[shelf][0] : '',
    lights = g?.lights ?? 0,
    price: number | undefined = lightPrices[lights];
  const here = atDock(frame, self) && !frame.combat && !frame.dead,
    /** Of a guild that waits to be dissolved the server takes nothing but this. The line under its name says so. */
    stands = (cmd: string) => !g?.closing || /^(collect|cancel|leave|expel|review|safe)/.test(cmd);
  const [asked, confirm, sent] = useAsk(
    frame,
    (id) =>
      g && [g.id, g.owner, g.lights, g.closing, g.successor?.id, g.members.length, /^(give|lamps):/.test(id) && here],
    busy,
  );
  const tabNames = [...(enabled(h, 'guild') ? ['Bang hội'] : []), 'Quanh đây', 'Riêng tư', ...(v?.staff ? ['Hỗ trợ'] : [])];
  const guild = (a: string) => act('guild:' + a);
  const safe = (a: string) => act('safe:' + a);
  /** `open` is false for what the server refuses for now. A line beside it says why. */
  const order = (label: string, cmd: string, open = true, primary = false) => (
    <Button primary={primary} disabled={busy || !open || !stands(cmd)} onClick={() => guild(cmd)}>
      {label}
    </Button>
  );
  /** `cost` says what is spent, lost or changed by it. */
  const ask = (label: string, id: string, cost = '', open = true) =>
    asked === id ? (
      <Confirm
        label={'Xác nhận · ' + label}
        busy={busy}
        onConfirm={() => {
          sent();
          if (/^(review|safe):/.test(id)) act(id);
          else guild(id);
        }}
        onCancel={() => confirm('')}
      >
        {cost && <p>{cost}</p>}
      </Confirm>
    ) : (
      <Button disabled={busy || !open || !stands(id)} onClick={() => confirm(id)}>
        {label}
      </Button>
    );
  /** The question about a ticket stands at the foot, away from its ticket, so it names it. */
  const decide =
    (r: Report) =>
    (label: string, id: string, cost = '') =>
      ask(label, id, 'Phiếu ' + r.id.slice(0, 8) + ' · ' + r.target.name + '. ' + cost);
  const page = tabNames.includes(tab) ? tab : 'Quanh đây';
  const about = (a: GuildListing) => (
    <>
      <p>
        {crests[a.crest]} · {a.name} · {a.id.slice(0, 4)} · {a.count}/24
      </p>
      {(a.hours || a.greet !== undefined) && (
        <p>
          {[a.hours && 'Thường có mặt · ' + hoursText(a.hours), a.greet !== undefined && '“' + greetings[a.greet] + '”']
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
    </>
  );
  const door = (a: GuildListing) =>
    a.closed ? (
      <p>Chờ giải tán</p>
    ) : a.count >= 24 && !a.asked && !a.invited ? (
      <p className="world-unmet">Đã đủ người</p>
    ) : a.invited ? (
      <div className="world-row">
        {order('Nhận lời', 'join:' + a.id)}
        {order('Từ chối', 'withdraw:' + a.id)}
      </div>
    ) : (
      order(a.asked ? 'Rút đơn' : 'Xin gia nhập', (a.asked ? 'withdraw:' : 'apply:') + a.id)
    );
  return (
    <>
      <Choice
        label="Nhà đèn"
        className="choice--words"
        options={tabNames.map((name) => ({ name, value: name, content: name }))}
        value={page}
        onChange={(value) => {
          set(value);
          confirm('');
          detail('');
        }}
      />
      {!v ? (
        <Opening what="sổ nhà đèn" ask={() => act('read')} />
      ) : (
        <>
          {page === 'Bang hội' &&
            (!h.linked ? (
              <p className="world-unmet">
                Liên kết tài khoản trong Nhật ký, mục Khôi phục để xin vào bang. Muốn lập bang, hãy gióng chuông ở hồ
                rồi về Bến Đèn.
              </p>
            ) : !g ? (
              <>
                {directory.field}
                {v.directory.length === 0 && <p>Không thấy bang nào.</p>}
                {v.directory.map((a) => (
                  <div key={a.id} className="world-recipe">
                    {about(a)}
                    {door(a)}
                  </div>
                ))}
                <Pager at={v.guildPage} go={directory.turn} />
                <p className="settings__label">Lập bang tại Bến Đèn</p>
                <input
                  className="world-field"
                  placeholder="Tên bang"
                  aria-label="Tên bang"
                  value={name}
                  maxLength={20}
                  onChange={(e) => write(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                />
                <Choice
                  label="Biểu trưng"
                  className="choice--words"
                  options={crests.map((name, i) => ({ name, value: String(i), content: name }))}
                  value={crest}
                  onChange={pick}
                />
                {!h.quests.includes('lake') ? (
                  <p className="world-unmet">Gióng chuông ở Miếu cổ rồi về bến.</p>
                ) : (
                  !here && <ToDock what="Lập bang" {...{ frame, track }} />
                )}
                {order('Lập bang', 'create:' + crest + ':' + name, here && h.quests.includes('lake'), true)}
              </>
            ) : (
              <>
                <p className="settings__label">
                  {crests[g.crest]} · {g.name} · {g.id.slice(0, 4)} · {g.members.length}/24
                </p>
                <p>
                  {own && own !== chief ? ranks[standing(own, v.at)] + ' · Bang chủ ' + chief?.name : 'Bạn là bang chủ'}
                  {g.hours ? ' · Thường có mặt ' + hoursText(g.hours) : ''}
                </p>
                {g.greet !== undefined && <p>“{greetings[g.greet]}”</p>}
                {own && !full && (
                  <p>
                    Tân binh đọc bảng tin và góp công. Còn {remaining((own.trial ?? 0) - v.at)} là thành viên, hoặc sớm
                    hơn khi phó bang nhận.
                  </p>
                )}
                {g.closing && (
                  <p className="world-unmet">
                    {g.closing > v.at ? (
                      <>Chờ giải tán · Còn {remaining(g.closing - v.at)}. Việc của bang tạm khóa.</>
                    ) : (
                      t('account.guildWaits')
                    )}
                  </p>
                )}
                <p className="settings__label">Bảng tin · {notices[g.message]}</p>
                {!!g.takers?.length && (
                  <p>
                    Đã nhận việc ·{' '}
                    {g.members
                      .filter((m) => g.takers!.includes(m.id))
                      .map((m) => m.name)
                      .join(', ')}
                  </p>
                )}
                {!g.closing &&
                  (g.takers?.includes(self.id)
                    ? order('Trả việc', 'drop')
                    : full
                      ? order('Nhận việc', 'take:' + g.message)
                      : null)}
                {!here && !g.closing && (gift || g.stage < projects.length || price !== undefined) && (
                  <ToDock what="Góp công, đặt kỷ vật và treo đèn" {...{ frame, track }} />
                )}
                {enabled(h, 'home') && (
                  <>
                    {exhibits(g).length > 0 && (
                      <p>
                        Kệ trưng bày ·{' '}
                        {exhibits(g)
                          .map((e) => e.what + ' của ' + e.name)
                          .join(' · ')}
                      </p>
                    )}
                    <div className="world-row">
                      {gift && order('Góp bản ' + gift, 'exhibit', here)}
                      {own?.display && order('Cất bản trưng bày', 'collect')}
                    </div>
                  </>
                )}
                {g.stage < projects.length ? (
                  <>
                    <p className="settings__label">
                      {projects[g.stage]} · {g.points}/{projectGoal(g.stage)} điểm
                    </p>
                    <p>
                      10 quái đánh tay cho một đèn công · Đang có {s.lamps} đèn · {s.hunted}/10 quái
                    </p>
                    <p>
                      Đi cùng một người mới từ bến tới bia đá cho một công dẫn đường
                      {s.led ? ' · Đang có ' + s.led : ''}
                    </p>
                    <p>Ai góp cho công trình này sẽ nhận kỷ vật khi xong · Bạn đã góp {own ? helped(g, own) : 0} điểm</p>
                    <div className="world-row">
                      {order('Góp đèn · ' + shares.light + ' điểm', 'give:light', here)}
                      {ask(
                        'Góp phôi khóa · ' + shares.blank + ' điểm',
                        'give:blank',
                        'Dùng 1 phôi khóa, đang có ' + blanks + '.',
                        here,
                      )}
                      {!!s.led && order('Góp công dẫn đường · ' + shares.guide + ' điểm', 'give:guide', here)}
                    </div>
                  </>
                ) : (
                  <p>Đã hoàn thành ba công trình</p>
                )}
                {g.stage > 0 && !g.closing && (
                  <>
                    <p className="settings__label">Đèn treo thêm · {lights}/4</p>
                    {price === undefined ? (
                      <p>Nhà đèn đã treo đủ.</p>
                    ) : h.ash < price ? (
                      <p className="world-unmet">
                        Đèn thứ {lights + 1} cần {price} tro · Đang có {h.ash}
                      </p>
                    ) : (
                      ask(
                        'Treo đèn thứ ' + (lights + 1) + ' · ' + price + ' tro',
                        'lamps:' + lights,
                        `Dùng ${price} tro của bạn, còn ${h.ash - price}. Đèn thuộc về bang và không lấy lại được.`,
                        here,
                      )
                    )}
                  </>
                )}
                {s.earned.length > 0 && <p>Kỷ vật · {s.earned.join(' · ')}</p>}
                {g.requests.map((r) => (
                  <div className="world-recipe" key={r.id}>
                    <p>Đơn của {r.name}</p>
                    <div className="world-row">
                      {order('Duyệt đơn', 'accept:' + r.id)}
                      {order('Từ chối', 'deny:' + r.id)}
                    </div>
                  </div>
                ))}
                <p className="settings__label">Thành viên</p>
                {g.members.map((m) => (
                  <div key={m.id}>
                    <Button onClick={() => detail(m.id === member ? '' : m.id)}>
                      {[
                        m.name,
                        ranks[standing(m, v.at)],
                        m.points + ' điểm',
                        hoursText(m.hours),
                        enabled(h, 'home') && m.display,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Button>
                    {member === m.id && (
                      <div className="world-row">
                        {rank >= 2 && rank > m.rank && (
                          <>
                            {ranks.map(
                              (label, i) =>
                                i !== standing(m, v.at) &&
                                i < rank && <span key={i}>{order(label, 'role:' + m.id + ':' + i)}</span>,
                            )}
                            {ask('Mời rời bang', 'expel:' + m.id, m.name + ' sẽ rời bang và giữ kỷ vật đã nhận.')}
                          </>
                        )}
                        {m.rank === 2 &&
                          rank === 3 &&
                          ask('Trao chức', 'offer:' + m.id, m.name + ' nhận lời sẽ là bang chủ, bạn thành phó bang.')}
                        {m.rank === 2 &&
                          rank === 2 &&
                          v.at - g.active >= 2592000000 &&
                          ask(
                            'Đề cử',
                            'elect:' + m.id,
                            'Bang chủ vắng ba mươi ngày. Cả bang bỏ phiếu cho ' + m.name + ' trong bảy ngày.',
                          )}
                        {(v.near.some((p) => p.id === m.id) || (full && v.mates?.includes(m.id))) && (
                          <Button onClick={() => send('team:invite-' + m.id)}>Mời vào nhóm</Button>
                        )}
                        {m.id !== self.id && (
                          <Button disabled={busy} onClick={() => safe('block:' + m.id)}>
                            Chặn
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {g.successor && (
                  <>
                    <p>
                      Đề cử {g.members.find((m) => m.id === g.successor?.id)?.name} · Đổi chủ cần đăng nhập lại trong 10
                      phút.
                    </p>
                    <div className="world-row">
                      {order(g.successor.voters ? 'Tán thành' : 'Nhận chức', 'agree')}
                      {order('Hủy đề cử', 'undo')}
                    </div>
                  </>
                )}
                {rank >= 2 && (
                  <>
                    <p className="settings__label">Đăng bảng tin</p>
                    <p className="world-unmet">Đang treo · {notices[g.message]}</p>
                    <div className="world-row">
                      {notices.map((n, i) => (
                        <Button
                          key={n}
                          disabled={busy || i === g.message || !!g.closing}
                          onClick={() => guild('notice:' + i)}
                        >
                          {n}
                        </Button>
                      ))}
                    </div>
                  </>
                )}
                {!g.closing && (
                  <>
                    <Hours label="Giờ của bạn" value={own?.hours} busy={busy} save={(n) => guild('hours:me:' + n)} />
                    {rank === 3 && (
                      <Hours label="Giờ của bang" value={g.hours} busy={busy} save={(n) => guild('hours:guild:' + n)} />
                    )}
                  </>
                )}
                {rank === 3 && !g.closing && g.stage > 1 && (
                  <>
                    <p className="settings__label">Màu đèn</p>
                    <Choice
                      label="Màu đèn"
                      className="choice--words"
                      options={dyes.map((name, i) => ({ name, value: String(i), content: name }))}
                      value={String(g.dye ?? 0)}
                      onChange={(i) => !busy && i !== String(g.dye ?? 0) && guild('dye:' + i)}
                    />
                    <p className="settings__label">Câu chào</p>
                    <Choice
                      label="Câu chào"
                      className="choice--words"
                      options={greetings.map((name, i) => ({ name, value: String(i), content: name }))}
                      value={String(g.greet ?? '')}
                      onChange={(i) => !busy && i !== String(g.greet ?? '') && guild('greet:' + i)}
                    />
                  </>
                )}
                <p className="settings__label">Sổ thay đổi</p>
                {g.log.slice(0, whole ? undefined : recent).map((line, i) => {
                  const said = readSaid(v.told?.[i]);
                  return <p key={i}>{said ? dayOf(line) + words(said) : line}</p>;
                })}
                {!whole && g.log.length > recent && <Button onClick={() => unroll(true)}>Xem cả sổ</Button>}
                {rank === 3
                  ? g.closing
                    ? order('Hủy giải tán', 'cancel')
                    : ask('Giải tán sau 72 giờ', 'close:' + g.id, 'Trong 72 giờ vẫn hủy được. Sau đó bang mất hẳn.')
                  : ask('Rời bang', 'leave', 'Vào lại phải xin, và đợi đủ 72 giờ mới giữ đèn cho bang.')}
              </>
            ))}
          {page === 'Quanh đây' && (
            <>
              {!v.near.length && <p>Chưa có nhân vật khác trong vòng 32 m.</p>}
              {v.near.map((p) => (
                <div className="world-recipe" key={p.id}>
                  <p>
                    {p.name} · {p.id.slice(0, 4)}
                  </p>
                  {p.guild && enabled(h, 'guild') && (
                    <>
                      {about(p.guild)}
                      {!g && h.linked && door(p.guild)}
                    </>
                  )}
                  <div className="world-row">
                    {rank >= 2 &&
                      !g?.closing &&
                      !g?.members.some((m) => m.id === p.id) &&
                      order('Mời vào bang', 'invite:' + p.id)}
                    <Button disabled={busy} onClick={() => safe((s.muted.includes(p.id) ? 'unmute:' : 'mute:') + p.id)}>
                      {s.muted.includes(p.id) ? 'Bật tín hiệu' : 'Tắt tín hiệu'}
                    </Button>
                    <Button disabled={busy} onClick={() => safe('block:' + p.id)}>
                      Chặn
                    </Button>
                    <Button onClick={() => detail(member === p.id ? '' : p.id)}>Báo cáo</Button>
                  </div>
                  {member === p.id && (
                    <>
                      <p>Chọn lý do để gửi phiếu hỗ trợ.</p>
                      {complaints.map((c, i) => (
                        <Button
                          key={c}
                          disabled={busy}
                          onClick={() => {
                            safe('report:' + p.id + ':' + i);
                            detail('');
                          }}
                        >
                          {c}
                        </Button>
                      ))}
                    </>
                  )}
                </div>
              ))}
            </>
          )}
          {page === 'Riêng tư' && (
            <>
              <p>Chỉ đồng đội thấy vị trí từ xa. Chặn ngắt lời mời và rời nhóm chung.</p>
              <Button disabled={busy} onClick={() => safe('quiet')}>{s.quiet ? 'Mở lời mời' : 'Đóng lời mời'}</Button>
              <Lend hero={h} toggle={() => safe('shade')} busy={busy} />
              {s.blocks.map((p) => (
                <Button key={p.id} disabled={busy} onClick={() => safe('unblock:' + p.id)}>
                  Bỏ chặn {p.name}
                </Button>
              ))}
              {s.muted.map((id) => (
                <Button key={id} disabled={busy} onClick={() => safe('unmute:' + id)}>
                  Bật tín hiệu · {id.slice(0, 4)}
                </Button>
              ))}
            </>
          )}
          {page === 'Hỗ trợ' && v.market?.books && <BooksReport books={v.market.books} />}
          {page === 'Hỗ trợ' &&
            v.cases?.map((r) => (
              <div key={r.id}>
                <p>
                  {r.id.slice(0, 8)} · {r.target.name} · {complaints[r.reason]}
                </p>
                {!r.review && !r.parcel && (
                  <p>
                    {new Date(r.at).toLocaleString('vi-VN')} · Người báo · {r.from.slice(0, 6)}
                    {r.ref && ' · Trận ' + r.ref}
                  </p>
                )}
                {r.parcel ? (
                  <ParcelCase ticket={r} me={self.id} now={v.at} ask={decide(r)} />
                ) : r.review ? (
                  <>
                    <p>
                      Giao dịch {r.review.charge.ref.slice(0, 8)} · Phí {r.review.charge.amount} đồng ·{' '}
                      {feeQuestions[r.review.question]}
                    </p>
                    {r.from === self.id ? (
                      <p className="world-unmet">Cần người khác xử lý phiếu này.</p>
                    ) : (
                      <>
                        {r.review.proposal && r.review.proposal.at + 86400000 >= v.at ? (
                          <>
                            <p>Đề nghị hoàn · {refundReasons[r.review.proposal.reason]}</p>
                            {r.review.proposal.by === self.id ? (
                              <p>Chờ người duyệt thứ hai</p>
                            ) : (
                              decide(r)(
                                'Duyệt hoàn ' + r.review.charge.amount + ' đồng',
                                'review:accept:' + r.id + ':' + r.review.proposal.code,
                                'Tiền về ví ngay, không thu lại được.',
                              )
                            )}
                          </>
                        ) : (
                          <>
                            <p>Đối chiếu giao dịch gốc trước khi đề nghị hoàn.</p>
                            {refundReasons.map((reason, i) => (
                              <div key={i}>
                                {decide(r)(
                                  'Đề nghị · ' + reason,
                                  'review:offer:' + r.id + ':' + i,
                                  'Hoàn ' + r.review!.charge.amount + ' đồng khi người thứ hai duyệt trong 24 giờ.',
                                )}
                              </div>
                            ))}
                          </>
                        )}
                        {decide(r)(
                          'Giữ nguyên phí',
                          'review:reject:' + r.id,
                          'Phiếu đóng lại, không hỏi lại được cho phí này.',
                        )}
                      </>
                    )}
                  </>
                ) : r.from === self.id ? (
                  <p className="world-unmet">Cần người khác xử lý phiếu này.</p>
                ) : (r.held ?? 0) > v.at ? (
                  <>
                    <p>Đang hạn chế · Còn {remaining(r.held! - v.at)}. Đóng phiếu vẫn giữ hạn chế.</p>
                    <div className="world-row">
                      <Button disabled={busy} onClick={() => safe('restore:' + r.id)}>Bỏ hạn chế</Button>
                      {decide(r)('Đóng phiếu', 'safe:resolve:' + r.id, 'Hạn chế vẫn giữ tới hết giờ.')}
                    </div>
                  </>
                ) : (
                  <div className="world-row">
                    <Button disabled={busy} onClick={() => safe('resolve:' + r.id)}>Đóng phiếu</Button>
                    <Button disabled={busy} onClick={() => safe('restrict:' + r.id)}>Hạn chế 24 giờ</Button>
                  </div>
                )}
              </div>
            ))}
          {page === 'Hỗ trợ' && v.later && <p>Còn {v.later} phiếu mới hơn, hiện ra khi các phiếu trên đã đóng.</p>}
        </>
      )}
      <Button onClick={() => act('read')}>Cập nhật sổ</Button>
    </>
  );
}
