import Phaser from 'phaser';
import type { PortalAdapterContract } from '../../platform/PortalAdapter';
import { LIVING_RIFT_PALETTE } from '../GameConfig';

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
} as const;

export interface CoreSceneServices {
  portal: PortalAdapterContract;
}

export class BootScene extends Phaser.Scene {
  private readonly portal: PortalAdapterContract;

  constructor(services: CoreSceneServices) {
    super({ key: SCENE_KEYS.BOOT });
    this.portal = services.portal;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(LIVING_RIFT_PALETTE.midnightBlue);
    this.portal.loadingStart();
    this.scene.start(SCENE_KEYS.PRELOAD);
  }
}
