import type { Rect } from './Unicorn';

export type ObstacleType =
  | 'spikes'
  | 'floating_rock'
  | 'energy_barrier'
  | 'crystal_wall';

export interface Obstacle {
  id: number;
  type: ObstacleType;
  x: number;
  y: number; // bottom-left or center-bottom reference
  width: number;
  height: number;
  destructibleByDash: boolean;
  reinforced?: boolean;
  slowTimer?: number;
  destroyed: boolean;
  bobPhase: number;
}

export function getObstacleHitbox(obs: Obstacle): Rect {
  // Inset hitboxes inside outer visual outlines so collisions always feel fair
  let padX = 10;
  let padTop = 8;
  let padBottom = 0;

  if (obs.type === 'spikes') {
    padX = 11;
    padTop = 10;
  } else if (obs.type === 'floating_rock') {
    padX = 11;
    padTop = 8;
    padBottom = 8;
  } else if (obs.type === 'energy_barrier') {
    padX = 8;
    padTop = 9;
  } else if (obs.type === 'crystal_wall') {
    padX = 7;
    padTop = 8;
  }

  return {
    x: obs.x + padX,
    y: obs.y - obs.height + padTop,
    width: Math.max(10, obs.width - padX * 2),
    height: Math.max(12, obs.height - padTop - padBottom),
  };
}
