import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import api, { photoUrl } from '../api';
import { useSession } from '../session';
import DashboardShell from '../components/DashboardShell';
import Dialog from '../components/Dialog';
import PhotoPicker from '../components/PhotoPicker';
import { Entry } from '../components/TraditionDetail';
import { ChevronIcon } from '../components/icons';
import './Profile.css';

function Avatar({ user }) {
  if (user.avatar) return <img className="avatar" src={photoUrl(user.avatar, 'thumb')} alt="" />;
  return <span className="avatar" aria-hidden="true">{user.first_name[0]}{user.last_name[0]}</span>;
}

function Photos() {
  const [traditions, setTraditions] = useState(null);
  const [entries, setEntries] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [openId, setOpenId] = useState(null);
  const grid = useRef(null);
  const numbersLine = useRef(null);

  useEffect(() => {
    api.get('/traditions')
      .then((response) => setTraditions(response.data))
      .catch((err) => {
        console.error('Error fetching traditions:', err);
        setLoadFailed(true);
      });
    api.get('/entries')
      .then((response) => setEntries(response.data.entries))
      .catch((err) => {
        console.error('Error fetching entries:', err);
        setLoadFailed(true);
      });
  }, []);

  const replaceEntry = (entry) => setEntries((prev) => prev.map((e) => (e.entry_id === entry.entry_id ? entry : e)));
  // The dialog and its thumbnail go together, so focus moves to the thumbnail that takes its place, or to
  // the numbers when none is left.
  const removeEntry = (entry) => {
    const index = entries.indexOf(entry);
    flushSync(() => {
      setEntries(entries.filter((e) => e !== entry));
      setOpenId(null);
    });
    const buttons = grid.current.querySelectorAll('button');
    (buttons[Math.min(index, buttons.length - 1)] ?? numbersLine.current).focus();
  };
  const open = entries?.find((e) => e.entry_id === openId);

  // Counted over the active traditions, like Home. Entries come newest first, so the last is the first one.
  let numbers = null;
  if (traditions && entries) {
    const done = traditions.filter((t) => entries.some((e) => e.tradition_id === t.tradition_id)).length;
    const first = entries.at(-1) && new Date(entries.at(-1).created_at).toLocaleDateString(undefined, { dateStyle: 'medium' });
    numbers = first ? `${done} of ${traditions.length} done · first one ${first}` : 'Nothing logged yet.';
  }

  return (
    <>
      <p className="profile-numbers" ref={numbersLine} tabIndex={-1}>{numbers}</p>

      {loadFailed && <p className="profile-empty">Couldn&apos;t load your photos.</p>}
      {entries?.length === 0 && <p className="profile-empty">No photos yet. Log a tradition and it shows up here.</p>}
      <ul className="profile-grid" ref={grid}>
        {entries?.map((entry) => (
          <li key={entry.entry_id}>
            <button
              type="button"
              aria-label={`${entry.tradition.title}, ${new Date(entry.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
              onClick={() => setOpenId(entry.entry_id)}
            >
              <img src={photoUrl(entry.photo, 'thumb')} alt="" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <Dialog label={open.tradition.title} onClose={() => setOpenId(null)}>
          <div className="detail profile-entry">
            <h2 className="detail-title">{open.tradition.title}</h2>
            <Entry entry={open} onChange={replaceEntry} onRemove={removeEntry} />
          </div>
        </Dialog>
      )}
    </>
  );
}

function EditDetails({ onClose }) {
  const { user, setUser } = useSession();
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

  const send = async (part, request) => {
    setSaving(part);
    setError(null);
    try {
      const { data } = await request();
      // Rendered at once, so that the caller can move focus within the form as it now is.
      flushSync(() => {
        setUser(data.user);
        setSaving(null);
      });
      return true;
    } catch (err) {
      setError({ part, text: err.response?.data?.error || 'Could not save it. Try again.' });
      setSaving(null);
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
    // Closed through the element rather than by unmounting, so that focus goes back to the row.
    const dialog = e.currentTarget.closest('dialog');
    const changes = Object.fromEntries(Object.entries(fields).filter(([name, value]) => value !== String(user[name])));
    if (Object.keys(changes).length === 0 || await send('details', () => api.patch('/auth/me', changes))) dialog.close();
  };

  const field = (name, label, props) => (
    <label className="field">
      {label}
      <input value={fields[name]} disabled={busy} onChange={(e) => setFields({ ...fields, [name]: e.target.value })} {...props} />
    </label>
  );

  return (
    <Dialog label="Edit details" busy={busy} onClose={onClose}>
      <form className="profile-form" onSubmit={save}>
        <h2 className="profile-form-title">Edit details</h2>
        <div className="profile-avatar">
          <Avatar user={user} />
          <PhotoPicker ref={photoInput} className="button button-quiet" disabled={busy} onPick={changePhoto}>
            {saving === 'photo' ? 'Saving...' : 'Change photo'}
          </PhotoPicker>
          {user.avatar && (
            <button type="button" className="button button-quiet" disabled={busy} onClick={removePhoto}>
              {saving === 'remove' ? 'Removing...' : 'Remove photo'}
            </button>
          )}
        </div>
        {error && error.part !== 'details' && <p className="form-error" role="alert">{error.text}</p>}
        {field('first_name', 'First name', { autoComplete: 'given-name', required: true })}
        {field('last_name', 'Last name', { autoComplete: 'family-name', required: true })}
        {field('username', 'Username', { autoComplete: 'username', required: true })}
        {field('graduation_year', 'Graduation year', { inputMode: 'numeric' })}
        <label className="field">
          Email
          <input value={user.email} readOnly />
        </label>
        {error?.part === 'details' && <p className="form-error" role="alert">{error.text}</p>}
        <button type="submit" className="button" disabled={busy}>{saving === 'details' ? 'Saving...' : 'Save'}</button>
      </form>
    </Dialog>
  );
}

function ChangePassword({ onClose }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [changed, setChanged] = useState(false);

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
      setCurrent('');
      setNext('');
      setConfirm('');
      setChanged(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not change it. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const field = (label, value, set, autoComplete) => (
    <label className="field">
      {label}
      <input type="password" autoComplete={autoComplete} value={value} disabled={saving} onChange={(e) => set(e.target.value)} />
    </label>
  );

  return (
    <Dialog label="Change password" busy={saving} onClose={onClose}>
      <form className="profile-form" onSubmit={submit}>
        <h2 className="profile-form-title">Change password</h2>
        {field('Current password', current, setCurrent, 'current-password')}
        {field('New password', next, setNext, 'new-password')}
        {field('Confirm new password', confirm, setConfirm, 'new-password')}
        {error && <p className="form-error" role="alert">{error}</p>}
        {changed && <p className="profile-changed" role="status">Password changed. Other devices are signed out.</p>}
        <button type="submit" className="button" disabled={saving}>{saving ? 'Changing...' : 'Change password'}</button>
      </form>
    </Dialog>
  );
}

function Profile() {
  const { user, logout } = useSession();
  const [dialog, setDialog] = useState(null);
  const [logoutError, setLogoutError] = useState('');
  const student = user.role === 'student';

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
    } catch {
      setLogoutError("Couldn't log out. Try again.");
    }
  };

  return (
    <DashboardShell>
      <div className="profile">
        <header className="page-header profile-header">
          <Avatar user={user} />
          <div>
            <h1 className="profile-name">{user.first_name} {user.last_name}</h1>
            <p className="profile-handle">
              @{user.username} · Class of {user.graduation_year}
            </p>
          </div>
        </header>

        {student && <Photos />}

        <ul className="profile-rows">
          <li>
            <button type="button" className="profile-row" onClick={() => setDialog('details')}>
              Edit details
              <ChevronIcon />
            </button>
          </li>
          <li>
            <button type="button" className="profile-row" onClick={() => setDialog('password')}>
              Change password
              <ChevronIcon />
            </button>
          </li>
          <li>
            <Link to="/suggest" className="profile-row">
              Suggest a tradition
              <ChevronIcon />
            </Link>
          </li>
          {student && (
            <li>
              <Link to="/feedback" className="profile-row">
                Send feedback
                <ChevronIcon />
              </Link>
            </li>
          )}
          <li>
            <button type="button" className="profile-row profile-logout" onClick={handleLogout}>Log out</button>
          </li>
        </ul>
        {logoutError && <p className="form-error profile-logout-error" role="alert">{logoutError}</p>}
      </div>

      {dialog === 'details' && <EditDetails onClose={() => setDialog(null)} />}
      {dialog === 'password' && <ChangePassword onClose={() => setDialog(null)} />}
    </DashboardShell>
  );
}

export default Profile;
