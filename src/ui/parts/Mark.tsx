import { signs } from '../../world/signs';

/** `says` is for a sign that tells something the words beside it do not. */
export function Mark({ of, says }: { of: keyof typeof signs; says?: string }) {
  return (
    <svg
      className="world-mark"
      data-of={of}
      viewBox="0 0 16 16"
      role={says && 'img'}
      aria-label={says}
      aria-hidden={says ? undefined : true}
    >
      <path d={signs[of]} />
    </svg>
  );
}
