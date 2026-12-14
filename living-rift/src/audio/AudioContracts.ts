export type SoundCueId =
  | 'footstep'
  | 'jump'
  | 'land'
  | 'weave_start'
  | 'weave_hover'
  | 'weave_connect'
  | 'weave_cancel'
  | 'bridge_restore'
  | 'crystal_chime'
  | 'level_complete'
  | 'ui_tap';

export interface AudioServiceContract {
  unlock(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  play(cue: SoundCueId): void;
  dispose(): void;
}

export class NoopAudioService implements AudioServiceContract {
  private muted = false;

  unlock(): void {}

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  play(_cue: SoundCueId): void {}

  dispose(): void {}
}
