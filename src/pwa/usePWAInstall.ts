import { useCallback, useEffect, useState } from 'react';
import {
  PWA_DISMISS_COOLDOWN_KEY,
  PWA_DISMISS_COOLDOWN_MS,
  PWA_DISMISS_SESSION_KEY,
  detectPlatformCapabilities,
  shouldAutoShowInstallBanner,
} from './installUtils';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function readSessionDismissed(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' &&
      sessionStorage.getItem(PWA_DISMISS_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function readCooldownUntil(): number {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(PWA_DISMISS_COOLDOWN_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function probePlatform() {
  if (typeof window === 'undefined') {
    return { isInstalled: false, isIOS: false, isMobile: false };
  }
  const matchStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const navStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  return detectPlatformCapabilities({
    userAgent: window.navigator.userAgent || '',
    maxTouchPoints: window.navigator.maxTouchPoints || 0,
    matchMediaStandalone: matchStandalone,
    navigatorStandalone: navStandalone,
  });
}

function isEmbeddedOrHtml5Export(): boolean {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (env?.VITE_HTML5_EXPORT === 'true') return true;
  } catch {
    // Ignore env read failure
  }
  try {
    if (typeof window !== 'undefined') {
      return window.self !== window.top;
    }
  } catch {
    // Cross-origin iframe access throws SecurityError -> definitely embedded
    return true;
  }
  return false;
}

export interface PWAInstallState {
  isInstalled: boolean;
  isIOS: boolean;
  isMobile: boolean;
  canPromptNatively: boolean;
  showBanner: boolean;
  showHelpDialog: boolean;
  setShowHelpDialog: (open: boolean) => void;
  install: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  dismissBanner: () => void;
}

export function usePWAInstall(): PWAInstallState {
  const embeddedOrPortal = isEmbeddedOrHtml5Export();
  const initialPlatform = probePlatform();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(
    initialPlatform.isInstalled || embeddedOrPortal
  );
  const [isIOS, setIsIOS] = useState<boolean>(initialPlatform.isIOS);
  const [isMobile, setIsMobile] = useState<boolean>(initialPlatform.isMobile);
  const [sessionDismissed, setSessionDismissed] = useState<boolean>(() => readSessionDismissed());
  const [cooldownUntil, setCooldownUntil] = useState<number>(() => readCooldownUntil());
  const [showHelpDialog, setShowHelpDialog] = useState(false);

  useEffect(() => {
    const syncPlatform = () => {
      const probed = probePlatform();
      setIsInstalled(probed.isInstalled || embeddedOrPortal);
      setIsIOS(probed.isIOS);
      setIsMobile(probed.isMobile);
    };

    syncPlatform();
    if (embeddedOrPortal) {
      return undefined;
    }

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;

    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
        setDeferredPrompt(null);
        setShowHelpDialog(false);
      }
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowHelpDialog(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    if (mql && typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (mql && typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', handleDisplayModeChange);
      }
    };
  }, [embeddedOrPortal]);

  const dismissBanner = useCallback(() => {
    const until = Date.now() + PWA_DISMISS_COOLDOWN_MS;
    setSessionDismissed(true);
    setCooldownUntil(until);
    try {
      sessionStorage.setItem(PWA_DISMISS_SESSION_KEY, '1');
      localStorage.setItem(PWA_DISMISS_COOLDOWN_KEY, String(until));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (isInstalled || embeddedOrPortal) return 'unavailable';
    if (!deferredPrompt) {
      setShowHelpDialog(true);
      return 'unavailable';
    }

    const promptEvent = deferredPrompt;
    setDeferredPrompt(null);
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        return 'accepted';
      }
      dismissBanner();
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt, dismissBanner, embeddedOrPortal, isInstalled]);

  const showBanner =
    !embeddedOrPortal &&
    shouldAutoShowInstallBanner({
      isInstalled,
      canPromptNatively: deferredPrompt !== null,
      isIOS,
      sessionDismissed,
      cooldownUntil,
      now: Date.now(),
    });

  return {
    isInstalled,
    isIOS,
    isMobile,
    canPromptNatively: deferredPrompt !== null,
    showBanner,
    showHelpDialog,
    setShowHelpDialog,
    install,
    dismissBanner,
  };
}
