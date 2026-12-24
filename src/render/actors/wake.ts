/** The way something long has come, and where every part of it is that follows the first. */
import { Vector3 } from 'three';

/** Metres between two places that are remembered. */
const GRAIN = 0.12;

export class Wake {
  /** Where each part is, from the first to the last. `follow` puts them on the way; whoever draws them may shift them after that. */
  readonly points: Vector3[];
  /** Metres that the first part has gone. */
  travelled = 0;
  private readonly places: Vector3[];
  /** Index of the latest place, and how many there are. */
  private latest = 0;
  private count = 0;

  constructor(
    parts: number,
    private readonly step: number,
  ) {
    this.points = Array.from({ length: parts }, () => new Vector3());
    this.places = Array.from({ length: Math.ceil(((parts + 1) * step) / GRAIN) + 2 }, () => new Vector3());
  }

  /** All of it hangs straight down below a place, a little behind it. */
  begin(x: number, y: number, z: number, facing: number): void {
    const size = this.places.length;
    this.latest = 0;
    this.count = size;
    this.travelled = 0;
    // The latest place is the first of the list, those before it follow from the end.
    this.places.forEach((place, i) => {
      const back = ((size - i) % size) * GRAIN;
      place.set(x - Math.sin(facing) * back * 0.3, y - back * 0.95, z - Math.cos(facing) * back * 0.3);
    });
  }

  /** The first part is there now. */
  follow(at: Vector3): void {
    const { places } = this;
    const gone = at.distanceTo(places[this.latest]);
    if (gone >= GRAIN) {
      // A long step is remembered in short ones.
      const from = this.points[0].copy(places[this.latest]);
      const steps = Math.min(places.length, Math.floor(gone / GRAIN));
      for (let i = 1; i <= steps; i++) {
        this.latest = (this.latest + 1) % places.length;
        places[this.latest].lerpVectors(from, at, (i * GRAIN) / gone);
        this.travelled += GRAIN;
      }
      this.count = Math.min(places.length, this.count + steps);
    }
    this.lay(at);
  }

  private lay(at: Vector3): void {
    const { places, points, step } = this;
    points[0].copy(at);
    let before = at;
    let index = this.latest;
    let left = this.count;
    let passed = 0;
    for (let i = 1; i < points.length; i++) {
      const wanted = i * step;
      let next = places[index];
      let length = before.distanceTo(next);
      while (passed + length < wanted && left > 1) {
        passed += length;
        before = next;
        index = (index + places.length - 1) % places.length;
        left--;
        next = places[index];
        length = before.distanceTo(next);
      }
      points[i].lerpVectors(before, next, length > 0 ? Math.min(1, (wanted - passed) / length) : 0);
    }
  }
}
