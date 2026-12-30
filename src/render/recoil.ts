/** How the view steps back from a blow. Both cameras ask here, and the one of the Tower is held against the desktop build, so nothing of
 * the open world may be imported. */

/** The share of its distance that it goes back, quickly, and comes forward again. `share`: how much of that he wants to see. */
export function stepBack(age: number, share: number, { seconds, back = 0 }: { readonly seconds: number; readonly back?: number }): number {
  if (!back || !share || age < 0 || age >= seconds) return 0;
  const t = age / seconds,
    out = Math.min(1, t * 4);
  return share * back * out * (2 - out) * (1 - Math.max(0, (t - 0.25) / 0.75) ** 2) ** 2;
}
