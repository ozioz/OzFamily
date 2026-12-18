'use client';

import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { tr } from '@/i18n';

const LEGACY_DISMISS_KEY = 'ozfamily_a2hs_dismissed_v1';
const SESSION_DISMISS_KEY = 'ozfamily_a2hs_session_dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<'ios' | 'android' | null>(null);
  const [isDismissed, setIsDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    if ('serviceWorker' in window.navigator) {
      window.navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => reg.update().catch(() => undefined))
        .catch(() => undefined);
    }

    try {
      window.localStorage.removeItem(LEGACY_DISMISS_KEY);
    } catch {
      // Ignore storage access errors
    }

    if (isStandaloneMode()) {
      return;
    }

    try {
      if (window.sessionStorage.getItem(SESSION_DISMISS_KEY) === '1') {
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    setIsDismissed(false);

    const ua = window.navigator.userAgent;
    if (/iPhone|iPad|iPod/i.test(ua)) {
      setPlatform('ios');
    } else if (/Android/i.test(ua)) {
      setPlatform('android');
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setIsDismissed(true);
    setDeferredPrompt(null);
    try {
      window.sessionStorage.setItem(SESSION_DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleAndroidInstall = async () => {
    if (!deferredPrompt) {
      return;
    }
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (choice.outcome === 'accepted') {
      setIsDismissed(true);
    }
  };

  if (isDismissed || (!deferredPrompt && !platform)) {
    return null;
  }

  const isIosBanner = platform === 'ios' && !deferredPrompt;

  return (
    <div className="max-w-lg mx-auto px-4 pt-3">
      <div className="rounded-2xl bg-teal-900 text-white px-4 py-3 shadow-sm flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          {isIosBanner ? (
            <Share className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
          ) : (
            <Download className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold">
              {isIosBanner ? tr.pwa.iosTitle : tr.pwa.androidTitle}
            </p>
            <p className="text-[11px] text-teal-100 leading-snug mt-0.5">
              {isIosBanner
                ? tr.pwa.iosSteps
                : deferredPrompt
                  ? tr.pwa.androidSubtitle
                  : tr.pwa.androidManualSteps}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={() => void handleAndroidInstall()}
              className="min-h-[40px] rounded-xl bg-amber-400 text-slate-900 px-3 text-xs font-extrabold hover:bg-amber-300 transition"
            >
              {tr.pwa.installButton}
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={tr.pwa.dismissAria}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-teal-200 hover:bg-teal-800 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
