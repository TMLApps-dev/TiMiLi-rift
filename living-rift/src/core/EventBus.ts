import type { MagicAbilityId } from './GameConfig';
import type { LevelObjectiveProgress, LevelResult } from '../puzzles/types';
import type { HudViewState } from '../ui/types';

export interface LivingRiftEvents {
  'hud:updated': HudViewState;
  'ability:selected': { ability: MagicAbilityId };
  'weave:started': { anchorId: string; ability: MagicAbilityId };
  'weave:connected': { fromId: string; toId: string; ability: MagicAbilityId };
  'weave:cancelled': { reason: 'released' | 'invalid' | 'interrupted' };
  'objective:progress': LevelObjectiveProgress;
  'level:started': { levelId: string };
  'level:completed': LevelResult;
  'level:failed': { levelId: string; reason: string };
  'audio:muteChanged': { muted: boolean };
}

type EventHandler<T> = (payload: T) => void;

export class TypedEventBus {
  private listeners = new Map<keyof LivingRiftEvents, Set<EventHandler<never>>>();

  on<K extends keyof LivingRiftEvents>(
    event: K,
    handler: EventHandler<LivingRiftEvents[K]>
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as EventHandler<never>);
    return () => this.off(event, handler);
  }

  off<K extends keyof LivingRiftEvents>(
    event: K,
    handler: EventHandler<LivingRiftEvents[K]>
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(handler as EventHandler<never>);
  }

  emit<K extends keyof LivingRiftEvents>(
    event: K,
    payload: LivingRiftEvents[K]
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as EventHandler<LivingRiftEvents[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
