import type { WeavePoint } from './WeaveTypes';

export interface SampledPathPoint {
  x: number;
  y: number;
  dist: number; // Cumulative arc length from start
}

/**
 * Stores a smooth arc-length parameterized magical ribbon path.
 * Pre-computes cumulative distances once upon completion so 60 FPS unicorn
 * interpolation does zero per-frame allocations.
 */
export class WeavePath {
  private points: SampledPathPoint[] = [];
  private totalLength = 0;

  clear(): void {
    this.points.length = 0;
    this.totalLength = 0;
  }

  isEmpty(): boolean {
    return this.points.length < 2 || this.totalLength <= 1;
  }

  getTotalLength(): number {
    return this.totalLength;
  }

  getPoints(): readonly SampledPathPoint[] {
    return this.points;
  }

  /**
   * Builds a smooth Catmull-Rom interpolated path from raw control points,
   * anchored cleanly at start and finish so the unicorn never teleports.
   */
  buildFromControlPoints(rawPoints: readonly WeavePoint[], subdivisionsPerSegment = 10): void {
    this.points.length = 0;
    this.totalLength = 0;

    if (rawPoints.length < 2) return;

    // Deduplicate overly close consecutive points
    const clean: WeavePoint[] = [rawPoints[0]];
    for (let i = 1; i < rawPoints.length; i++) {
      const prev = clean[clean.length - 1];
      const cur = rawPoints[i];
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      if (dx * dx + dy * dy >= 64 || i === rawPoints.length - 1) {
        clean.push(cur);
      }
    }

    if (clean.length < 2) return;

    let cumDist = 0;
    let prevX = clean[0].x;
    let prevY = clean[0].y;
    this.points.push({ x: prevX, y: prevY, dist: 0 });

    for (let i = 0; i < clean.length - 1; i++) {
      const p0 = clean[Math.max(0, i - 1)];
      const p1 = clean[i];
      const p2 = clean[i + 1];
      const p3 = clean[Math.min(clean.length - 1, i + 2)];

      for (let s = 1; s <= subdivisionsPerSegment; s++) {
        const t = s / subdivisionsPerSegment;
        const x = catmullRom(p0.x, p1.x, p2.x, p3.x, t);
        const y = catmullRom(p0.y, p1.y, p2.y, p3.y, t);
        const segLen = Math.hypot(x - prevX, y - prevY);
        cumDist += segLen;
        this.points.push({ x, y, dist: cumDist });
        prevX = x;
        prevY = y;
      }
    }

    this.totalLength = cumDist;
  }

  /**
   * Samples exact position and unit tangent direction at arc-length distance `s`.
   */
  sampleAtDistance(s: number, out: { x: number; y: number; tx: number; ty: number }): boolean {
    if (this.points.length < 2) return false;

    const clamped = Math.max(0, Math.min(this.totalLength, s));

    // Binary search for segment containing `clamped`
    let lo = 0;
    let hi = this.points.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.points[mid].dist <= clamped) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }

    const a = this.points[lo];
    const b = this.points[lo + 1];
    const segLen = b.dist - a.dist;
    const ratio = segLen > 0.0001 ? (clamped - a.dist) / segLen : 0;

    out.x = a.x + (b.x - a.x) * ratio;
    out.y = a.y + (b.y - a.y) * ratio;

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.0001) {
      out.tx = dx / len;
      out.ty = dy / len;
    } else {
      out.tx = 1;
      out.ty = 0;
    }
    return true;
  }

  /**
   * Computes average minimum distance from this woven path to a suggested guide polyline,
   * used to award Precision Bonus without requiring pixel-perfect drawing.
   */
  computeGuideAlignmentScore(guidePoints: readonly WeavePoint[]): number {
    if (this.points.length === 0 || guidePoints.length === 0) return 0;
    let totalErr = 0;
    const step = Math.max(1, Math.floor(this.points.length / 16));
    let count = 0;
    for (let i = 0; i < this.points.length; i += step) {
      const pt = this.points[i];
      let minDist = Infinity;
      for (let g = 0; g < guidePoints.length; g++) {
        const d = Math.hypot(pt.x - guidePoints[g].x, pt.y - guidePoints[g].y);
        if (d < minDist) minDist = d;
      }
      totalErr += minDist;
      count++;
    }
    const meanErr = count > 0 ? totalErr / count : 999;
    // <= 75 world px average deviation earns precision bonus
    return Math.max(0, Math.min(1, 1 - (meanErr - 35) / 110));
  }
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}
