import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
const listeners = new Set<() => void>();

function notifyAll() {
  listeners.forEach((fn) => fn());
}

function checkStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

function detectIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isTouchMac =
    window.navigator.platform === 'MacIntel' &&
    window.navigator.maxTouchPoints > 1;
  return /iphone|ipad|ipod/i.test(ua) || isTouchMac;
}

if (typeof window !== 'undefined') {
  installedFlag = checkStandaloneMode();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notifyAll();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedFlag = true;
    notifyAll();
  });

  window
    .matchMedia?.('(display-mode: standalone)')
    .addEventListener('change', (e) => {
      if (e.matches) {
        installedFlag = true;
        deferredPrompt = null;
        notifyAll();
      }
    });
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'manual';

/**
 * Captures the browser's `beforeinstallprompt` event globally and provides an
 * install trigger plus standalone/iOS detection for desktop and mobile browsers.
 */
export function usePwaInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick((t) => t + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const isInstalled = installedFlag || checkStandaloneMode();
  const canInstallNatively = Boolean(deferredPrompt);
  const isIos = detectIosDevice();

  const triggerInstall = useCallback(async (): Promise<InstallOutcome> => {
    if (!deferredPrompt) {
      return 'manual';
    }
    const promptEvt = deferredPrompt;
    deferredPrompt = null;
    notifyAll();

    try {
      await promptEvt.prompt();
      const choice = await promptEvt.userChoice;
      if (choice.outcome === 'accepted') {
        installedFlag = true;
        notifyAll();
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'manual';
    }
  }, []);

  return {
    isInstalled,
    canInstallNatively,
    isIos,
    triggerInstall,
  };
}
