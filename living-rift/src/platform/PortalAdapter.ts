export type PortalProvider = 'standalone' | 'crazygames' | 'poki';

export interface PortalAdapterContract {
  readonly provider: PortalProvider;
  init(): Promise<void>;
  loadingStart(): void;
  loadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  happyTime(): void;
  requestRewardedAd(): Promise<{ rewarded: boolean }>;
  onMuteChange(listener: (muted: boolean) => void): () => void;
}

export class StandalonePortalAdapter implements PortalAdapterContract {
  readonly provider: PortalProvider = 'standalone';

  async init(): Promise<void> {}
  loadingStart(): void {}
  loadingFinished(): void {}
  gameplayStart(): void {}
  gameplayStop(): void {}
  happyTime(): void {}

  async requestRewardedAd(): Promise<{ rewarded: boolean }> {
    return { rewarded: false };
  }

  onMuteChange(_listener: (muted: boolean) => void): () => void {
    return () => {};
  }
}

export function detectPortalAdapter(): PortalAdapterContract {
  // Future Stage 4: inspect window.CrazyGames?.SDK or window.PokiSDK cleanly
  return new StandalonePortalAdapter();
}
