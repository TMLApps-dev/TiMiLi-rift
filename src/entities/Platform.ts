import type { Rect } from './Unicorn';

export type PlatformKind = 'main_island' | 'elevated_bridge';

export interface Platform {
  id: number;
  kind: PlatformKind;
  x: number;
  y: number; // Top walkable surface Y
  width: number;
  height: number;
  hasLeftBridgePost: boolean;
  hasRightBridgePost: boolean;
  seed: number;
}

export function getPlatformSurfaceBox(p: Platform): Rect {
  return {
    x: p.x,
    y: p.y,
    width: p.width,
    height: p.height,
  };
}
