/** The rings that fill, or empty, round the button of a skill: one for each thing that it waits for. */
const OUTER = '0,-33 28.6,-16.5 28.6,16.5 0,33 -28.6,16.5 -28.6,-16.5';
const INNER = '0,-29.4 25.5,-14.7 25.5,14.7 0,29.4 -25.5,14.7 -25.5,-14.7';

interface GaugeProps {
  /** 0 to 1. The skill can be used from the notch on, if there is one. */
  outer: number;
  notch?: number;
  /** 0 to 1, in the colour of souls. */
  inner?: number;
  ready: boolean;
  /** The inner one is full, and so is worth more. */
  calls?: boolean;
}

export function Gauge({ outer, notch, inner, ready, calls }: GaugeProps) {
  return (
    <svg className="gauge" viewBox="-31 -35.5 62 71" preserveAspectRatio="none" aria-hidden="true" data-ready={ready} data-calls={calls}>
      <polygon className="gauge__bed" points={OUTER} />
      <polygon className="gauge__outer" points={OUTER} pathLength={1} strokeDasharray={outer + ' 1'} />
      {notch !== undefined && <polygon className="gauge__notch" points={OUTER} pathLength={1} strokeDasharray={'0 ' + (notch - 0.005) + ' 0.01 1'} />}
      {inner !== undefined && <polygon className="gauge__inner" points={INNER} pathLength={1} strokeDasharray={inner + ' 1'} />}
    </svg>
  );
}
