import { Vec2 } from './Vec2';

export interface TerrainSample {
  height: number;
  normal: Vec2;
  slope: number;
  grounded: boolean;
}

/** Piecewise-linear terrain heightfield with optional seesaw overlays. */
export class Terrain {
  readonly points: Vec2[];
  readonly length: number;

  constructor(points: Array<{ x: number; y: number }>) {
    if (points.length < 2) {
      throw new Error('Terrain requires at least 2 points');
    }
    this.points = points.map((p) => new Vec2(p.x, p.y));
    this.length = this.points[this.points.length - 1]!.x - this.points[0]!.x;
  }

  sample(x: number): TerrainSample {
    const pts = this.points;
    if (x <= pts[0]!.x) {
      const a = pts[0]!;
      const b = pts[1]!;
      return this.segmentSample(a, b, a.x);
    }
    if (x >= pts[pts.length - 1]!.x) {
      const a = pts[pts.length - 2]!;
      const b = pts[pts.length - 1]!;
      return this.segmentSample(a, b, b.x);
    }

    // Binary search for segment
    let lo = 0;
    let hi = pts.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid]!.x <= x) lo = mid;
      else hi = mid;
    }
    return this.segmentSample(pts[lo]!, pts[hi]!, x);
  }

  private segmentSample(a: Vec2, b: Vec2, x: number): TerrainSample {
    const dx = b.x - a.x;
    const t = dx === 0 ? 0 : (x - a.x) / dx;
    const height = a.y + (b.y - a.y) * t;
    const slope = dx === 0 ? 0 : (b.y - a.y) / dx;
    // Outward (skyward) normal in y-down space
    const normal = new Vec2(slope, -1).normalize();
    return { height, normal, slope, grounded: true };
  }

  /** Approximate arc length along the surface from startX to endX. */
  surfaceDistance(startX: number, endX: number, steps = 32): number {
    const dx = (endX - startX) / steps;
    let dist = 0;
    let prev = this.sample(startX);
    for (let i = 1; i <= steps; i++) {
      const x = startX + dx * i;
      const cur = this.sample(x);
      dist += Math.hypot(dx, cur.height - prev.height);
      prev = cur;
    }
    return dist;
  }

  /** Check that finish is reachable — continuous heightfield with no infinite cliffs. */
  isFinishReachable(finishX: number): boolean {
    const start = this.points[0]!.x;
    const end = this.points[this.points.length - 1]!.x;
    if (finishX < start || finishX > end) return false;
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1]!;
      const b = this.points[i]!;
      if (!(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(b.x) && Number.isFinite(b.y))) {
        return false;
      }
      if (b.x <= a.x) return false;
      // Reject absurd vertical walls that trap the bike forever
      const slope = Math.abs((b.y - a.y) / (b.x - a.x));
      if (slope > 8) return false;
    }
    return true;
  }
}
