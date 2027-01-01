/**
 * The skills of whoever has something of his own to gather for them, on a desk, under the thumbs and in the old layout. What they are
 * called, their signs, the rings round them and why one of them does nothing come from the description of his calling (src/ui/crafts),
 * which the open world draws from as well.
 */
import { useT } from '../../i18n/useT';
import type { HudSkill } from '../../engine/fighters';
import { BLOWS, looks } from '../crafts';
import { percent, pointed } from '../format';
import { ActionHint } from '../parts/Button';
import { Cool, Hex } from '../parts/Hex';
import { Icon } from '../parts/icons';
import { Meter } from '../parts/Meter';
import { hold } from '../parts/tap';
import { useHud } from '../store';
import { fighting } from '../voice';
import { SkillButton, type TouchInput } from '../touch/TouchControls';

/** Null for the swordsman, whose bars are older than this. */
export const useLook = () => useHud((s) => (s.craft && s.hand.calling ? looks[s.hand.calling] : null));

/** The sign of a blow of his. */
export const useBlow = () => useHud((s) => BLOWS[fighting(s.hand.calling)][0]);

/** The sign and the name of a skill. As long as one lacks something and nobody can say which it will be, it goes by the name of its slot. */
function useFace(length: 'name' | 'short') {
  const t = useT('tower');
  const look = useLook();
  return ({ slot, id, lacks }: HudSkill) => {
    const face = (lacks && look?.waits?.[slot]) || look!.skills[id]!;
    return { icon: face.icon, label: t(face[length]) };
  };
}

function Rest({ seconds }: { seconds: number }) {
  const t = useT('tower');
  return <Cool seconds={seconds} says={(left) => t('fight.rests', { seconds: left })} writes={(left) => pointed(t, String(left))} />;
}

function Rings({ slot }: Pick<HudSkill, 'slot'>) {
  const craft = useHud((s) => s.craft);
  const Gauge = useLook()?.gauges?.[slot];
  return Gauge && craft && <Gauge craft={craft} />;
}

/** Why the one that he has just asked for did nothing. */
export function Refusal({ touch }: { touch: boolean }) {
  const t = useT('tower');
  const look = useLook() ?? looks.sword;
  const refused = useHud((s) => s.refused);
  const rest = useHud((s) => Math.ceil(s.craft ? (s.skills.find(({ slot }) => slot === s.refused?.[0])?.rest ?? 0) : s.volleyRest));
  const why = refused?.[1];
  const reason = why && look.reasons[why];
  if (!refused || (why === 'rest' ? !rest : !reason)) return null;
  return (
    <p className="fight-refusal" role="status">
      {!touch && <ActionHint action={refused[0]} />}
      {why === 'rest' ? t('world.resting', { n: rest }) : t(reason!)}
    </p>
  );
}

/** What he gathers, for whoever cannot see the rings. */
export function Gathered() {
  const t = useT('tower');
  const craft = useHud((s) => s.craft);
  const Meters = useLook()?.Meters;
  if (!craft || !Meters) return null;
  return (
    <div className="sr-only">
      <Meters craft={craft} t={t} />
    </div>
  );
}

const useLit = () => {
  const craft = useHud((s) => s.craft);
  const look = useLook();
  return ({ id, rest, lacks }: HudSkill) => !!craft && !!look?.lit?.(id, craft, !lacks && rest <= 0);
};

/** A row of hexagons. */
export function SkillKeys({ input }: { input: TouchInput }) {
  const skills = useHud((s) => s.skills);
  const gauges = useLook()?.gauges;
  const face = useFace('name');
  const lit = useLit();
  return (
    <>
      {skills.map((skill) => {
        const { slot, rest, lacks } = skill;
        const { icon, label } = face(skill);
        return (
          <Hex
            key={slot}
            label={label}
            data-lit={lit(skill)}
            {...hold(() => input.setSkill(slot, true), () => input.setSkill(slot, false), () => input.press(slot))}
            icon={<Icon name={icon} brushed />}
            hint={<ActionHint action={slot} />}
            ready={!lacks && rest <= 0}
            lacks={!!lacks}
            rings={gauges?.[slot] && <Rings slot={slot} />}
            cool={<Rest seconds={rest} />}
          />
        );
      })}
      <Gathered />
      <Refusal touch={false} />
    </>
  );
}

/** The same under the thumbs. There the last slot is left empty until something can come of it, as in the open world. */
export function SkillThumbs({ input, brushed }: { input: TouchInput; brushed: boolean }) {
  const skills = useHud((s) => s.skills);
  const face = useFace('short');
  const lit = useLit();
  return (
    <>
      {skills
        .filter(({ slot, rest, lacks }) => slot !== 'f' || (!lacks && rest <= 0))
        .map((skill) => {
          const { slot, rest, ready, lacks } = skill;
          const { icon, label } = face(skill);
          return (
            <SkillButton
              key={slot}
              input={input}
              slot={slot}
              placed
              icon={icon}
              glyph={brushed && <Icon name={icon} brushed />}
              className={'thumb--volley thumb--skill' + (lit(skill) ? ' thumb--lit' : '')}
              ready={ready}
              lacks={!!lacks}
              crest={
                <>
                  <Rings slot={slot} />
                  <Rest seconds={rest} />
                </>
              }
            >
              {label}
            </SkillButton>
          );
        })}
      <Gathered />
      <Refusal touch />
    </>
  );
}

/** The old layout has a thin bar for each: what he gathers for it, or how far it has rested. */
export function SkillBars() {
  const t = useT('tower');
  const skills = useHud((s) => s.skills);
  const craft = useHud((s) => s.craft);
  const shares = useLook()?.shares;
  const face = useFace('name');
  const lit = useLit();
  return (
    <>
      {skills.map((skill) => {
        const { slot, lacks, ready } = skill;
        const { icon, label } = face(skill);
        const share = (craft && shares?.[slot]?.(craft)) ?? ready;
        return (
          <div key={slot} className="ability ability--skill" data-ready={!lacks && ready >= 1} data-lit={lit(skill)}>
            <p className="ability__name" aria-hidden="true">
              <ActionHint action={slot} />
              <Icon name={icon} brushed />
            </p>
            <Meter label={label} value={share} text={!lacks && ready >= 1 ? t('fight.ready') : percent(share)} className="meter--thin" />
          </div>
        );
      })}
      <Refusal touch={false} />
    </>
  );
}
