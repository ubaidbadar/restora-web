// @vitest-environment jsdom
// @vitest-environment-options {"url": "https://app.restora.live/login"}
import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GoogleSignIn from './google_sign_in';
import useAuthStore from '../store/auth_store';

const mocks = vi.hoisted(() => ({
  providers: { web: ['google'], googleClientId: 'web-client.apps.googleusercontent.com' } as { web: string[]; googleClientId?: string } | undefined,
  loadProviders: vi.fn(),
  post: vi.fn(),
  prompt: vi.fn(),
  cancel: vi.fn(),
  initialize: vi.fn<(options: { callback: (response: { credential: string }) => void; nonce: string; client_id: string; auto_select: boolean; ux_mode: string; use_fedcm_for_button: boolean }) => void>(),
  renderButton: vi.fn((parent: HTMLElement, options: { click_listener: () => void }) => {
    const button = document.createElement('button');
    button.textContent = 'Continue with Google';
    button.onclick = options.click_listener;
    parent.append(button);
  }),
  error: vi.fn(),
}));
vi.mock('../config/sign_in_providers', () => ({ default: { cached: () => mocks.providers, load: mocks.loadProviders } }));
vi.mock('../config/auth_api', () => ({ default: { post: mocks.post } }));
vi.mock('../utils/toast', () => ({ default: { error: mocks.error } }));

function Location() {
  return <output>{useLocation().pathname}</output>;
}
function renderSignIn(path = '/login') {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <GoogleSignIn next="/orders" />
        <form onSubmit={event => event.preventDefault()}><button type="submit">Email sign in</button></form>
        <Location />
      </MemoryRouter>
    </StrictMode>,
  );
}

const stubGoogle = () => vi.stubGlobal('google', { accounts: { id: {
  initialize: mocks.initialize, prompt: mocks.prompt, cancel: mocks.cancel, renderButton: mocks.renderButton,
} } });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.providers = { web: ['google'], googleClientId: 'web-client.apps.googleusercontent.com' };
  useAuthStore.getState().setMe(null);
  vi.stubGlobal('isSecureContext', true);
  stubGoogle();
});
afterEach(() => {
  cleanup();
  document.querySelector('script[src="https://accounts.google.com/gsi/client"]')?.remove();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Google sign-in', () => {
  it('renders a reserved button area while provider discovery is pending, then the official button', async () => {
    mocks.providers = undefined;
    let resolveProviders!: (providers: { web: string[]; googleClientId?: string }) => void;
    mocks.loadProviders.mockReturnValue(new Promise(resolve => { resolveProviders = resolve; }));
    renderSignIn();
    const divider = screen.getByText('or');
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toHaveProperty('disabled', true);
    expect(mocks.prompt).not.toHaveBeenCalled();
    await act(async () => resolveProviders({ web: ['google'], googleClientId: 'web-client.apps.googleusercontent.com' }));
    expect(screen.getByRole('button', { name: 'Continue with Google' })).not.toHaveProperty('disabled', true);
    expect(screen.getByText('or')).toBe(divider);
    expect(mocks.renderButton).toHaveBeenCalled();
  });

  it('sets popup and FedCM button mode and offers One Tap without automatic sign-in', () => {
    renderSignIn();
    expect(mocks.initialize).toHaveBeenLastCalledWith(expect.objectContaining({
      client_id: mocks.providers?.googleClientId, auto_select: false, ux_mode: 'popup',
      use_fedcm_for_button: true, nonce: expect.any(String),
    }));
    expect(mocks.prompt).toHaveBeenCalled();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('exchanges a credential from the button or One Tap once without a redirect', async () => {
    const me = { user: { email: 'customer@example.com' }, mode: 'web' };
    mocks.post.mockResolvedValue({ data: { me } });
    renderSignIn();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    const { callback, nonce } = mocks.initialize.mock.lastCall![0];
    await act(async () => {
      callback({ credential: 'google-id-token' });
      callback({ credential: 'google-id-token' });
    });
    expect(mocks.post).toHaveBeenCalledExactlyOnceWith('/sign-in/social', {
      provider: 'google', idToken: { token: 'google-id-token', nonce },
    });
    expect(useAuthStore.getState().me).toEqual(me);
    expect(screen.getByText('/orders')).toBeTruthy();
  });

  it('keeps the official button usable if authentication fails', async () => {
    mocks.post.mockRejectedValue(new Error('Sign in failed'));
    renderSignIn();
    const { callback } = mocks.initialize.mock.lastCall![0];
    await act(async () => callback({ credential: 'bad-token' }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Sign in failed'));
    expect(useAuthStore.getState().me).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).not.toHaveProperty('disabled', true);
  });

  it('does not prompt automatically when deliberately adding another account', () => {
    renderSignIn('/login?add=1');
    expect(mocks.prompt).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
  });

  it('dismisses One Tap and ignores delayed credentials after email submit', () => {
    renderSignIn();
    const { callback } = mocks.initialize.mock.lastCall![0];
    fireEvent.click(screen.getByRole('button', { name: 'Email sign in' }));
    act(() => callback({ credential: 'late-token' }));
    expect(mocks.cancel).toHaveBeenCalled();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('supports a configured production client ID while an older server is live', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'production-web-client.apps.googleusercontent.com');
    mocks.providers = { web: ['google'] };
    renderSignIn();
    expect(mocks.initialize).toHaveBeenLastCalledWith(expect.objectContaining({ client_id: 'production-web-client.apps.googleusercontent.com' }));
  });

  it('does not use production fallback if the server disables Google', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'production-web-client.apps.googleusercontent.com');
    mocks.providers = { web: [] };
    renderSignIn();
    expect(mocks.prompt).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
  });

  it('loads the SDK once and does not prompt before provider confirmation', async () => {
    vi.stubGlobal('google', undefined);
    mocks.providers = undefined;
    let resolveProviders!: (providers: { web: string[]; googleClientId?: string }) => void;
    mocks.loadProviders.mockReturnValue(new Promise(resolve => { resolveProviders = resolve; }));
    renderSignIn();
    const script = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]')!;
    expect(script).not.toBeNull();
    stubGoogle();
    fireEvent.load(script);
    expect(mocks.prompt).not.toHaveBeenCalled();
    await act(async () => resolveProviders({ web: ['google'], googleClientId: 'web-client.apps.googleusercontent.com' }));
    expect(mocks.prompt).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('script[src="https://accounts.google.com/gsi/client"]')).toHaveLength(1);
  });
});
