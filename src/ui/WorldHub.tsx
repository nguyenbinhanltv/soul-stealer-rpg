import type { Frame, Member, Pose } from '../world/protocol';
import { memberState, type Threat } from '../world/hub';
import { Mark } from './parts/Mark';

/** Stable party order. The server's last known location is separate from visibility in the scene. */
export function Crew({members, self, frame}: {members: Member[]; self: Pose; frame: Frame}) {
  return (
    <ul className="world-crew" aria-label="Máu đồng đội">
      {members.filter(m => m.id !== self.id).map(m => {
        const state = memberState(m, frame.area, self);
        return (
          <li key={m.id} data-danger={state.danger} title={m.name + ' · ' + state.detail}>
            <i>{state.sign || <Mark of="hollow" />}</i>
            <span>{m.name}</span>
            <b>{state.detail}</b>
            <em style={{width: state.ratio * 100 + '%'}} />
          </li>
        );
      })}
    </ul>
  );
}

/** Lives inside the modal, outside the inert controls. Its size stays fixed when a warning lands. */
export function Watch({self, threat, combat}: {self: Pose; threat?: Threat; combat: boolean}) {
  return (
    <aside className="world-watch" aria-label="Trận đang tiếp diễn" data-danger={!!threat || self.hp < self.max * 0.3}>
      <b>{self.hp} / {self.max}</b>
      <span role="status">
        {threat ? (
          <>
            <i style={{display:'inline-block', transform:'rotate(' + (threat.direction.turn ?? 0) * 45 + 'deg)'}}>
              <Mark of={threat.direction.turn === null ? 'full' : 'next'} says={threat.direction.name} />
            </i> {threat.text}
          </>
        ) : combat ? 'Giao tranh' : 'Đang chơi'}
      </span>
      <em style={{width: Math.max(0, self.hp / self.max) * 100 + '%'}} />
    </aside>
  );
}
