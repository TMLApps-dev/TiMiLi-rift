import Phaser from 'phaser';
import { LIVING_RIFT_PALETTE } from '../GameConfig';
import { SCENE_KEYS, type CoreSceneServices } from './BootScene';

/**
 * Stage 0 PreloadScene foundation.
 * Stage 1 will register procedural character/environment textures and launch the first playable CONNECT level.
 */
export class PreloadScene extends Phaser.Scene {
  private readonly portal: CoreSceneServices['portal'];

  constructor(services: CoreSceneServices) {
    super({ key: SCENE_KEYS.PRELOAD });
    this.portal = services.portal;
  }

  preload(): void {
    // Stage 1 will generate/load cute fantasy sprite textures, islands, crystals, and audio cues.
  }

  create(): void {
    this.cameras.main.setBackgroundColor(LIVING_RIFT_PALETTE.midnightBlue);
    this.portal.loadingFinished();
  }
}
