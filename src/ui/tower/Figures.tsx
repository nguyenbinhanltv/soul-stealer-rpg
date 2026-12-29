/** A few numbers side by side, each under its name. */
export const Figures = ({ rows }: { rows: readonly (readonly [label: string, value: string])[] }) => (
  <dl className="page-figures">
    {rows.map(([label, value]) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd className="display">{value}</dd>
      </div>
    ))}
  </dl>
);
