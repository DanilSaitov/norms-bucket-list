import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useSession } from '../session';
import Avatar from '../components/Avatar';
import DashboardShell from '../components/DashboardShell';
import PhotoPicker from '../components/PhotoPicker';
import ScreenBar from '../components/ScreenBar';
import useMounted from '../useMounted';
import './Account.css';

function EditDetails() {
  const { user, setUser } = useSession();
  const navigate = useNavigate();
  const [fields, setFields] = useState({
    first_name: user.first_name,
    last_name: user.last_name,
    username: user.username,
    graduation_year: String(user.graduation_year),
  });
  // 'photo', 'remove' or 'details' while that request is out; an error shows by the part that failed.
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState(null);
  const busy = saving !== null;
  const photoInput = useRef(null);
  const mounted = useMounted();

  // True when it saved and the screen is still here to show it. The session is given a saved user either way.
  const send = async (part, request) => {
    setSaving(part);
    setError(null);
    try {
      const { data } = await request();
      if (!mounted.current) {
        setUser(data.user);
        return false;
      }
      // Rendered at once, so that the caller can move focus within the form as it now is.
      flushSync(() => {
        setUser(data.user);
        setSaving(null);
      });
      return true;
    } catch (err) {
      if (mounted.current) {
        setError({ part, text: err.response?.data?.error || 'Could not save it. Try again.' });
        setSaving(null);
      }
      return false;
    }
  };

  const changePhoto = (photo) => {
    const form = new FormData();
    form.append('photo', photo);
    send('photo', () => api.put('/auth/me/avatar', form));
  };

  const removePhoto = async () => {
    if (await send('remove', () => api.delete('/auth/me/avatar'))) photoInput.current.focus();
  };

  // Only what changed is sent: a graduation year now in the past would fail the server's check.
  const save = async (e) => {
    e.preventDefault();
    const changes = Object.fromEntries(Object.entries(fields).filter(([name, value]) => value !== String(user[name])));
    if (Object.keys(changes).length === 0 || await send('details', () => api.patch('/auth/me', changes))) navigate('/profile', { replace: true });
  };

  const field = (name, label, props) => (
    <label className="field">
      {label}
      <input value={fields[name]} disabled={busy} onChange={(e) => setFields({ ...fields, [name]: e.target.value })} {...props} />
    </label>
  );

  return (
    <DashboardShell busy={busy}>
      <form className="screen-form" onSubmit={save}>
        <ScreenBar back="/profile" title="Edit details" busy={busy} />
        <div className="account-avatar">
          <Avatar user={user} />
          <PhotoPicker ref={photoInput} className="account-text-button" disabled={busy} onPick={changePhoto}>
            {saving === 'photo' ? 'Saving...' : 'Change photo'}
          </PhotoPicker>
          {user.avatar && (
            <button type="button" className="account-text-button account-remove" aria-label="Remove photo" disabled={busy} onClick={removePhoto}>
              {saving === 'remove' ? 'Removing...' : 'Remove'}
            </button>
          )}
        </div>
        {error && error.part !== 'details' && <p className="form-error" role="alert">{error.text}</p>}
        <div className="account-names">
          {field('first_name', 'First name', { autoComplete: 'given-name', required: true })}
          {field('last_name', 'Last name', { autoComplete: 'family-name', required: true })}
        </div>
        {field('username', 'Username', { autoComplete: 'username', required: true })}
        {field('graduation_year', 'Graduation year', { inputMode: 'numeric' })}
        <label className="field">
          Email
          <input value={user.email} readOnly />
        </label>
        {error?.part === 'details' && <p className="form-error" role="alert">{error.text}</p>}
        <button type="submit" className="button" disabled={busy}>{saving === 'details' ? 'Saving...' : 'Save'}</button>
      </form>
    </DashboardShell>
  );
}

export function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [changed, setChanged] = useState(false);
  const mounted = useMounted();

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setChanged(false);
    if (next !== confirm) {
      setError("Passwords don't match.");
      return;
    }

    setSaving(true);
    try {
      await api.patch('/auth/password', { current_password: current, new_password: next });
      if (!mounted.current) return;
      setCurrent('');
      setNext('');
      setConfirm('');
      setChanged(true);
    } catch (err) {
      if (!mounted.current) return;
      setError(err.response?.data?.error || 'Could not change it. Try again.');
    }
    setSaving(false);
  };

  const field = (label, value, set, autoComplete) => (
    <label className="field">
      {label}
      <input type="password" autoComplete={autoComplete} value={value} disabled={saving} onChange={(e) => set(e.target.value)} />
    </label>
  );

  return (
    <DashboardShell busy={saving}>
      <form className="screen-form" onSubmit={submit}>
        <ScreenBar back="/profile" title="Change password" busy={saving} />
        {field('Current password', current, setCurrent, 'current-password')}
        {field('New password', next, setNext, 'new-password')}
        {field('Confirm new password', confirm, setConfirm, 'new-password')}
        {error && <p className="form-error" role="alert">{error}</p>}
        {changed && <p className="form-done" role="status">Password changed. Other devices are signed out.</p>}
        <button type="submit" className="button" disabled={saving}>{saving ? 'Changing...' : 'Change password'}</button>
      </form>
    </DashboardShell>
  );
}

export default EditDetails;
