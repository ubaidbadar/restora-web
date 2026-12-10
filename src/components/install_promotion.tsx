import { useEffect, useState } from 'react';
import toast from '../utils/toast';
import WINDOWS_APP_URL from '../constants/windows_app_url';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

interface InstallPromotionProps {
  active: boolean;
}

/** Promotes the Windows desktop app or the browser's PWA install prompt through the shared toast. */
export default function InstallPromotion({ active }: InstallPromotionProps) {
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform;
  const windows = platform ? platform === 'Windows' : /Windows NT/i.test(navigator.userAgent);
  const native = '__TAURI_INTERNALS__' in window;
  const [state, setState] = useState({
    prompt: null as BeforeInstallPromptEvent | null,
    installed: window.matchMedia?.('(display-mode: standalone)').matches === true || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    shown: false,
  });

  useEffect(() => {
    const media = window.matchMedia?.('(display-mode: standalone)');
    const isStandalone = () => media?.matches === true || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const beforeInstall = (event: Event) => {
      event.preventDefault();
      if (windows || native || isStandalone()) return;
      setState((current) => ({ ...current, prompt: event as BeforeInstallPromptEvent, installed: false, shown: false }));
    };
    const installed = () => setState((current) => ({ ...current, prompt: null, installed: true }));
    const displayModeChanged = () => setState((current) => ({ ...current, installed: isStandalone() }));

    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', installed);
    media?.addEventListener('change', displayModeChanged);
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', installed);
      media?.removeEventListener('change', displayModeChanged);
    };
  }, [windows, native]);

  useEffect(() => {
    if (!active || native || state.installed || state.shown) return;

    if (windows) {
      toast.info('Get Restora POS for Windows with built-in printing.', {
        label: 'Microsoft Store',
        onClick: () => { window.open(WINDOWS_APP_URL, '_blank', 'noopener,noreferrer'); },
      });
      setState((current) => ({ ...current, shown: true }));
      return;
    }
    if (!state.prompt) return;

    const deferred = state.prompt;
    const install = async () => {
      try {
        await deferred.prompt();
        const choice = await deferred.userChoice;
        setState((current) => ({ ...current, prompt: null, installed: current.installed || choice.outcome === 'accepted' }));
      } catch {
        setState((current) => ({ ...current, prompt: null }));
        toast.error('Could not open the install prompt. Try again from your browser menu.');
      }
    };

    toast.info('Install Restora for quick access.', {
      label: 'Install',
      onClick: () => void install(),
    });
    setState((current) => ({ ...current, shown: true }));
  }, [active, native, windows, state.prompt, state.installed, state.shown]);

  return null;
}
