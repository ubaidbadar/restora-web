import { useState } from 'react';
import { z } from 'zod';
import AuthCard from '../../components/auth_card';
import AuthForm from '../../components/auth_form';
import GoogleSignIn from '../../components/google_sign_in';
import authApi from '../../config/auth_api';
import useAuthStore from '../../store/auth_store';
import Button from '../../ui/button';
import Input from '../../ui/input';
import fieldError from '../../utils/field_error';

const schema = z.object({ code: z.string().trim().toUpperCase().transform(value => value.replace(/[ -]/g, '')).pipe(z.string().regex(/^[A-Z0-9]{6,16}$/, 'Enter the code from Restora POS')) });

/** Codes are typed from the Windows app. Never accept or approve codes from links. */
export default function DesktopLoginPage() {
  const me = useAuthStore(state => state.me);
  const [state, setState] = useState<{ code?: string; busy?: boolean; message?: string }>({});
  const respond = async (action: 'approve' | 'deny') => {
    if (!state.code || state.busy) return;
    setState({ ...state, busy: true });
    try {
      await authApi.post('/device/' + action, { userCode: state.code });
      setState({ message: action === 'approve' ? 'Return to Restora POS on Windows to finish signing in.' : 'Request declined. You can close this tab.' });
    } catch {
      setState({ message: 'This request could not be completed. Start again from Windows.' });
    }
  };
  return (
    <AuthCard title="Sign in to Restora POS" subtitle={me ? 'Signed in as ' + me.user.email : 'Continue with Google in this browser, then confirm your Windows device.'}>
      {!me ? <GoogleSignIn next="/desktop-login" divider={false} /> : me.mode !== 'web' ? (
        <p>Use your own Restora account to approve this device.</p>
      ) : state.message ? <p role="status">{state.message}</p> : state.code ? (
        <div className="flex flex-col gap-4">
          <p>Allow Restora POS on Windows to access your account? Confirm that your computer shows <strong>{state.code}</strong>. Only approve a request you started.</p>
          <Button disabled={state.busy} onClick={() => respond('approve')}>Sign in on Windows</Button>
          <Button variant="outline" disabled={state.busy} onClick={() => respond('deny')}>Decline</Button>
        </div>
      ) : (
        <AuthForm schema={schema} submitLabel="Check code" busyLabel="Checking…"
          onSubmit={async ({ data, onError, onSuccess }) => {
            try {
              const result = await authApi.get('/device', { params: { user_code: data.code } });
              if (result.data.client_id !== 'restora-windows' || result.data.scope) return onError('Unknown device request.');
              onSuccess('');
              setState({ code: data.code });
            } catch {
              onError('Invalid or expired code. Check the code on your PC.');
            }
          }}
          fields={({ register, errors }) => (
            <Input label="Code shown on your Windows PC" autoComplete="off" required {...register('code')} error={fieldError(errors, 'code')} />
          )}
        />
      )}
    </AuthCard>
  );
}
