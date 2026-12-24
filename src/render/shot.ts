/** Where the camera stands and what it looks at. */
export interface Shot {
  distance: number;
  pitch: number;
  yaw: number;
  /** Height of the point looked at. */
  lift: number;
  /** Moves the ronin right of centre, as a fraction of the half width, to leave room for text. */
  aside: number;
  fov: number;
}
