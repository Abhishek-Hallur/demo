import { useMutation } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getApiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Button } from './Button.jsx';
import { Card } from './Card.jsx';
import { Input } from './FormFields.jsx';
import { ErrorState, SuccessBanner } from './StateBlocks.jsx';

export function ChangePasswordCard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [banner, setBanner] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const mutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      setErrorMsg('');
      setBanner('');
      return api.post('/auth/change-password', { currentPassword, newPassword });
    },
    onSuccess: (res) => {
      setCurrentPassword('');
      setNewPassword('');
      setBanner(res.data?.data?.message || 'Password updated. Please sign in again.');
      timerRef.current = setTimeout(async () => {
        await logout();
        navigate('/login', { replace: true });
      }, 1600);
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err, 'Could not update password'))
  });

  return (
    <Card>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span
          aria-hidden="true"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            backgroundColor: 'var(--amber-surface)',
            color: 'var(--amber-ink)',
            display: 'grid',
            placeItems: 'center'
          }}
        >
          <KeyRound size={16} />
        </span>
        <h2 style={{ margin: 0 }}>Change password</h2>
      </div>

      <SuccessBanner message={banner} onDismiss={() => setBanner('')} />
      {errorMsg ? (
        <div style={{ marginBottom: 12 }}>
          <ErrorState title="Password update failed" message={errorMsg} />
        </div>
      ) : null}

      <form onSubmit={mutation.mutate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Input
          label="Current password"
          type="password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Input
            label="New password"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <span style={{ fontSize: 'var(--text-caption)', color: 'var(--text-muted)' }}>
            Use 8+ characters with uppercase, lowercase, and a number.
          </span>
        </div>
        <Button
          type="submit"
          variant="secondary"
          loading={mutation.isPending}
          style={{ alignSelf: 'flex-start' }}
        >
          Update password
        </Button>
      </form>
    </Card>
  );
}
