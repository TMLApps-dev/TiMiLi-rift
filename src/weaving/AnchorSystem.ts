import type { RiftAnchor, RiftZone, WeavePoint } from './WeaveTypes';

export interface AnchorStepResult {
  activatedAnchor: RiftAnchor | null;
  wrongOrderAnchor: RiftAnchor | null;
  reachedFinish: boolean;
  allAnchorsActivated: boolean;
}

/**
 * Pure, forgiving anchor detection and ordered sequence validation.
 * Supports sweeping finger curves without requiring straight lines.
 */
export class AnchorSystem {
  resetZoneAnchors(zone: RiftZone): void {
    for (let i = 0; i < zone.anchors.length; i++) {
      zone.anchors[i].activated = false;
      zone.anchors[i].activatedTime = 0;
    }
  }

  getActivatedCount(zone: RiftZone): number {
    let count = 0;
    for (let i = 0; i < zone.anchors.length; i++) {
      if (zone.anchors[i].activated) count++;
    }
    return count;
  }

  getNextExpectedOrder(zone: RiftZone): number {
    for (let i = 0; i < zone.anchors.length; i++) {
      if (!zone.anchors[i].activated) {
        return zone.anchors[i].order;
      }
    }
    return zone.anchors.length + 1;
  }

  /**
   * Checks a segment between `prevPt` and `currPt` against anchors so fast
   * swipe gestures never skip over an anchor between frames.
   */
  processStrokeSegment(
    zone: RiftZone,
    prevPt: WeavePoint,
    currPt: WeavePoint,
    worldTime: number
  ): AnchorStepResult {
    const result: AnchorStepResult = {
      activatedAnchor: null,
      wrongOrderAnchor: null,
      reachedFinish: false,
      allAnchorsActivated: false,
    };

    const expectedOrder = this.getNextExpectedOrder(zone);

    // Check if the segment touches any unactivated anchor
    for (let i = 0; i < zone.anchors.length; i++) {
      const anchor = zone.anchors[i];
      if (anchor.activated) continue;

      const dist = distancePointToSegment(anchor.x, anchor.y, prevPt.x, prevPt.y, currPt.x, currPt.y);
      if (dist <= anchor.radius) {
        if (anchor.order === expectedOrder) {
          anchor.activated = true;
          anchor.activatedTime = worldTime;
          result.activatedAnchor = anchor;
          break;
        } else {
          // Touched a future anchor out of order before the expected one
          result.wrongOrderAnchor = anchor;
          return result;
        }
      }
    }

    const allDone = this.getActivatedCount(zone) === zone.anchors.length;
    result.allAnchorsActivated = allDone;

    if (allDone) {
      const finishDist = distancePointToSegment(
        zone.finishPoint.x,
        zone.finishPoint.y,
        prevPt.x,
        prevPt.y,
        currPt.x,
        currPt.y
      );
      if (finishDist <= 68 || currPt.x >= zone.finishPoint.x - 16) {
        result.reachedFinish = true;
      }
    }

    return result;
  }

  /**
   * Forgiving pointer release validation: if all anchors were connected in order,
   * releasing anywhere near or past the last anchor completes cleanly to Finish!
   */
  canCompleteOnRelease(zone: RiftZone, releasePt: WeavePoint): boolean {
    if (this.getActivatedCount(zone) < zone.anchors.length) {
      return false;
    }
    const lastAnchor = zone.anchors[zone.anchors.length - 1];
    if (!lastAnchor) return false;
    const distToFinish = Math.hypot(
      releasePt.x - zone.finishPoint.x,
      releasePt.y - zone.finishPoint.y
    );
    const distToLast = Math.hypot(releasePt.x - lastAnchor.x, releasePt.y - lastAnchor.y);
    return distToFinish <= 165 || distToLast <= lastAnchor.radius * 1.8 || releasePt.x >= lastAnchor.x - 10;
  }
}

export function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 0.0001) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const projX = ax + abx * t;
  const projY = ay + aby * t;
  return Math.hypot(px - projX, py - projY);
}
