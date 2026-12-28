/** The small signs beside words. They are drawn, because the typefaces of the game do not hold them. */
const signs = {
  /** Now, or there. */
  full: 'M8 1.500L14.500 8L8 14.500L1.500 8Z',
  /** Not yet, or gone for now. */
  hollow: 'M8 1.500L14.500 8L8 14.500L1.500 8Z',
  dot: 'M8 3A5 5 0 1 0 8.010 3Z',
  done: 'M2 8.500L6.500 13L14 3.500',
  next: 'M1.500 8H14M9.500 3.500L14 8L9.500 12.500',
  up: 'M8 14.500V2M3.500 6.500L8 2L12.500 6.500',
};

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
