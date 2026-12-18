import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import authApi from '../config/auth_api';
import signInProviders from '../config/sign_in_providers';
import GoogleIcon from '../icons/google_icon';
import Button from '../ui/button';
import getAxiosMessage from '../utils/get_axios_message';
import toast from '../utils/toast';
import useAuthStore from '../store/auth_store';
import type Me from '@shared/me';

const GOOGLE_ERRORS: Record<string, string> = {
  account_not_linked: 'This email already has a Restora account that is not confirmed yet. Sign in with your password and confirm your email first, then Google works too.',
  unable_to_create_user: 'Google has not confirmed this email, so we could not make an account with it. Sign up with your email instead.',
};

interface GoogleIdentity {
  initialize: (options: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select: boolean;
    use_fedcm_for_button: boolean;
    ux_mode: 'popup';
    nonce: string;
  }) => void;
  renderButton: (parent: HTMLElement, options: {
    type: 'standard'; size: 'large'; theme: 'outline'; text: 'continue_with'; width: number;
    click_listener: () => void;
  }) => void;
  prompt: () => void;
  cancel: () => void;
}

type GoogleWindow = Window & { google?: { accounts?: { id: GoogleIdentity } } };
const scriptUrl = 'https://accounts.google.com/gsi/client';

/** One Google Identity client for the native browser account chooser and optional One Tap. */
export default function GoogleSignIn({ next, divider = true }: { next: string; divider?: boolean }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'busy' | 'unavailable'>('loading');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [data, setData] = useState(signInProviders.cached);
  const error = params.get('error');
  const adding = params.get('add') === '1';
  const googleEnabled = data?.web?.includes('google');
  const [showGoogle] = useState(data === undefined || Boolean(googleEnabled));
  const productionClientId = window.location.origin === 'https://app.restora.live' ? import.meta.env.VITE_GOOGLE_CLIENT_ID : undefined;
  const clientId = googleEnabled ? data?.googleClientId ?? productionClientId : undefined;
  const button = useRef<HTMLDivElement>(null);
  const dismissed = useRef(false);
  const signing = useRef(false);

  useEffect(() => {
    if (data) return;
    let active = true;
    signInProviders.load().then(providers => {
      if (active) setData(providers);
    }).catch(() => {
      if (active) setStatus('unavailable');
    });
    return () => { active = false; };
  }, [data]);

  const complete = useEffectEvent(async (credential: string, nonce: string) => {
    if (signing.current || dismissed.current) return;
    signing.current = true;
    setStatus('busy');
    try {
      const { data } = await authApi.post<{ me: Me }>('/sign-in/social', {
        provider: 'google', idToken: { token: credential, nonce },
      });
      if (!data.me) throw new Error('Google sign-in did not finish. Please try again.');
      useAuthStore.getState().setMe(data.me);
      navigate(next, { replace: true });
    } catch (err) {
      toast.error(getAxiosMessage(err));
    } finally {
      signing.current = false;
      setStatus('ready');
    }
  });

  useEffect(() => {
    if (!showGoogle) return;
    if (data && !clientId || !window.isSecureContext) {
      setStatus('unavailable');
      return;
    }
    const browser = window as GoogleWindow;
    const parent = button.current;
    if (!parent) return;
    let active = true;
    let identity: GoogleIdentity | undefined;
    const nonce = crypto.randomUUID();
    const initialize = () => {
      if (!active || !clientId) return;
      identity = browser.google?.accounts?.id;
      if (!identity) return;
      try {
        identity.initialize({
          client_id: clientId, ux_mode: 'popup', auto_select: false, use_fedcm_for_button: true, nonce,
          callback: ({ credential }) => { if (active && credential) void complete(credential, nonce); },
        });
        identity.renderButton(parent, {
          type: 'standard', size: 'large', theme: 'outline', text: 'continue_with',
          width: Math.min(400, Math.round(parent.clientWidth || 320)),
          click_listener: () => { dismissed.current = false; },
        });
        setStatus('ready');
        if (!adding && !error && !dismissed.current) identity.prompt();
      } catch {
        setStatus('unavailable');
      }
    };
    const fail = () => { if (active) setStatus('unavailable'); };
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${scriptUrl}"]`);
    const script = existing ?? document.createElement('script');
    if (browser.google?.accounts?.id) initialize();
    else {
      script.addEventListener('load', initialize, { once: true });
      script.addEventListener('error', fail, { once: true });
      if (!existing) {
        script.src = scriptUrl;
        script.async = true;
        document.head.append(script);
      }
    }
    const onSubmit = (event: Event) => {
      dismissed.current = true;
      identity?.cancel();
      if (signing.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener('submit', onSubmit, true);
    return () => {
      active = false;
      identity?.cancel();
      parent.replaceChildren();
      script.removeEventListener('load', initialize);
      script.removeEventListener('error', fail);
      document.removeEventListener('submit', onSubmit, true);
    };
  }, [clientId, data, showGoogle, adding, error]);

  if (!showGoogle) return null;
  return (
    <div className="flex flex-col gap-4">
      {error && error !== 'access_denied' && error !== 'cancelled' && (
        <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">
          {GOOGLE_ERRORS[error] ?? 'Google sign-in did not finish. Please try again.'}
        </p>
      )}
      <div className="relative min-h-10">
        <div ref={button} className={`flex min-h-10 w-full justify-center ${status === 'ready' ? '' : 'invisible pointer-events-none'}`} />
        {status !== 'ready' && <Button variant="outline" type="button" disabled className="absolute inset-0 w-full">
          <GoogleIcon />
          {status === 'busy' ? 'Signing in…' : status === 'unavailable' ? 'Google sign-in unavailable' : 'Continue with Google'}
        </Button>}
      </div>
      {divider && <p className="flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or</p>}
    </div>
  );
}
