import { useState } from 'react';
import { animals, grade, hint, levels, onRoad, stable, ticksFor, type Mount, type Pet } from '../world/animals';
import { distance, marks } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import type { AdventureProps } from './WorldAdventure';

export function WorldStable({ hero: h, self, frame, track, send, open }: AdventureProps) {
  const [tab, set] = useState('Thú cưỡi');
  const b = animals(h)!;
  const riding = tab === 'Thú cưỡi';
  const act = (arg: string) => send('path:pet:' + arg);
  const here = (area: string, id: string) =>
    frame.area === area && distance(self, marks(frame.area)[id]) <= 6 && !frame.combat;
  const dock = here('shore', 'dock');
  const kinds: (Mount | Pet)[] = riding ? ['horse', 'deer'] : ['bird', 'fox'];
  return (
    <>
      <p className="settings__label">
        {b.mount ? stable[b.mount] : 'Đi bộ'} · {b.pet ? stable[b.pet] : 'Đi một mình'}
      </p>
      <Choice
        label="Thú"
        className="choice--words"
        options={['Thú cưỡi', 'Bạn đường'].map((t) => ({ value: t, name: t, content: t }))}
        value={tab}
        onChange={set}
      />
      <p>
        {riding
          ? 'Nhanh hơn 25% trên đường lớn. Xuống thú khi đánh, rời đường hoặc tới cửa hẹp.'
          : 'Một chuyến cần 5 phút hoạt động và một lần góp công hạ địch. Bạn đường chỉ dẫn lối.'}
      </p>
      {riding && b.mount && onRoad(self, frame.area, frame.winter) && !frame.combat && (
        <Button primary onClick={() => send('ride')}>
          {frame.riding ? 'Xuống thú' : 'Lên thú'}
        </Button>
      )}
      {kinds.map((k) => {
        const active = k === b.pet || k === b.mount,
          owned = b.owned.includes(k),
          count = ticksFor(b, k);
        const area = k === 'deer' || k === 'bird' ? 'lake' : 'shore';
        const id = k === 'horse' && b.footsteps ? 'ferry' : area === 'lake' ? 'shrine' : 'bridge';
        const locate = owned ? 'dock' : id,
          region = owned ? 'shore' : area;
        const label = marks(region)[locate].label;
        const action = k === 'horse' && !b.footsteps ? 'trail' : k;
        return (
          <div className="world-recipe" key={k}>
            <h3 className="display">
              {stable[k]}
              {active ? ' · Đang chọn' : ''}
            </h3>
            {owned ? (
              <p>
                Bậc {grade(b, k)} · {count} {riding ? 'cột mốc' : 'chuyến'} · Mốc {levels(k).join(' / ')}
              </p>
            ) : (
              <p>{hint[k]}</p>
            )}
            <div className="world-row">
              {!active &&
                (here(region, locate) ? (
                  <Button onClick={() => act(action)}>
                    {owned
                      ? 'Chọn ' + stable[k]
                      : action === 'trail'
                        ? 'Xem dấu vó'
                        : k === 'deer'
                          ? 'Trao 1 dây cương'
                          : 'Đón ' + stable[k]}
                  </Button>
                ) : (
                  <Button onClick={() => track(frame.area === region ? locate : 'ferry')}>
                    Ghim {frame.area === region ? label : 'thuyền'}
                  </Button>
                ))}
              {!owned && h.journey?.features.includes('story') && <Button onClick={() => open('story')}>Theo đuổi</Button>}
              {active && dock && <Button onClick={() => act(riding ? 'rest' : 'dismiss')}>Về chuồng</Button>}
              {active && k === 'bird' && grade(b, k) >= 2 && (
                <Button aria-pressed={b.rare} onClick={() => act('rare')}>
                  Ưu tiên dấu cũ
                </Button>
              )}
            </div>
          </div>
        );
      })}
      <Button aria-pressed={b.hideOthers} onClick={() => act('hide')}>
        Ẩn thú nhỏ của người khác
      </Button>
    </>
  );
}
