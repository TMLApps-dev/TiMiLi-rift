export const PWA_DISMISS_SESSION_KEY = 'timili_pwa_install_session_dismissed';
export const PWA_DISMISS_COOLDOWN_KEY = 'timili_pwa_install_dismissed_until';
export const PWA_DISMISS_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

export interface PlatformProbeInput {
  userAgent: string;
  maxTouchPoints: number;
  matchMediaStandalone: boolean;
  navigatorStandalone: boolean;
}

export interface PlatformCapabilities {
  isInstalled: boolean;
  isIOS: boolean;
  isMobile: boolean;
}

export function detectPlatformCapabilities(input: PlatformProbeInput): PlatformCapabilities {
  const ua = input.userAgent || '';
  const isInstalled = Boolean(input.matchMediaStandalone || input.navigatorStandalone);
  const isIPadOSDesktopUA = /macintosh/i.test(ua) && input.maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/i.test(ua) || isIPadOSDesktopUA;
  const isMobile = isIOS || /android|webos|blackberry|iemobile|opera mini|mobile/i.test(ua);

  return {
    isInstalled,
    isIOS,
    isMobile,
  };
}

export interface InstallBannerVisibilityInput {
  isInstalled: boolean;
  canPromptNatively: boolean;
  isIOS: boolean;
  sessionDismissed: boolean;
  cooldownUntil: number;
  now: number;
}

export function shouldAutoShowInstallBanner(input: InstallBannerVisibilityInput): boolean {
  if (input.isInstalled) return false;
  if (input.sessionDismissed) return false;
  if (Number.isFinite(input.cooldownUntil) && input.cooldownUntil > input.now) return false;
  return input.canPromptNatively || input.isIOS;
}
