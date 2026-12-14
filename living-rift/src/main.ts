import Phaser from 'phaser';
import { TypedEventBus } from './core/EventBus';
import { ENGINE_BASE_CONFIG, LIVING_RIFT_CSS_PALETTE } from './core/GameConfig';
import { BootScene } from './core/scenes/BootScene';
import { PreloadScene } from './core/scenes/PreloadScene';
import { LocalPersistenceAdapter } from './persistence/PersistenceAdapter';
import { detectPortalAdapter, type PortalAdapterContract } from './platform/PortalAdapter';

export interface LivingRiftAppContext {
  game: Phaser.Game;
  events: TypedEventBus;
  persistence: LocalPersistenceAdapter;
  portal: PortalAdapterContract;
  destroy: () => void;
}

export async function createLivingRiftGame(
  parent: HTMLElement | string = 'game-root'
): Promise<LivingRiftAppContext> {
  const events = new TypedEventBus();
  const persistence = new LocalPersistenceAdapter();
  const portal = detectPortalAdapter();

  await portal.init();

  const services = { portal };
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: ENGINE_BASE_CONFIG.logicalWidth,
    height: ENGINE_BASE_CONFIG.logicalHeight,
    backgroundColor: LIVING_RIFT_CSS_PALETTE.midnightBlue,
    antialias: true,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 780 },
        debug: false,
      },
    },
    scene: [new BootScene(services), new PreloadScene(services)],
  });

  return {
    game,
    events,
    persistence,
    portal,
    destroy: () => {
      events.clear();
      game.destroy(true);
    },
  };
}

if (typeof document !== 'undefined') {
  const rootEl = document.getElementById('game-root');
  if (rootEl) {
    void createLivingRiftGame(rootEl);
  }
}
