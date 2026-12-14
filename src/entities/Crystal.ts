import type { Rect } from './Unicorn';

export type CrystalKind = 'cyan' | 'gold';

export interface Crystal {
  id: number;
  x: number;
  y: number;
  kind: CrystalKind;
  radius: number;
  shardValue: number;
  basePoints: number;
  overchargeValue: number;
  collected: boolean;
  bobPhase: number;
}

export function getCrystalHitbox(c: Crystal): Rect {
  const r = c.radius + 8;
  return {
    x: c.x - r,
    y: c.y - r,
    width: r * 2,
    height: r * 2,
  };
}
