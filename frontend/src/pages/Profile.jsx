import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { photoUrl } from '../api';
import { useSession } from '../session';
import Avatar from '../components/Avatar';
import DashboardShell from '../components/DashboardShell';
import { ChevronIcon, CollageIcon, IdeaIcon, LockIcon, LogOutIcon, MessageIcon, PenIcon, PhotosIcon } from '../components/icons';
import './Profile.css';

// Counted over the active traditions, like Home. Entries come newest first, so the last is the oldest.
function Numbers({ traditions, entries }) {
  const done = traditions.filter((t) => entries.some((e) => e.tradition_id === t.tradition_id)).length;
  const oldest = entries.at(-1);
  return (
    <p className="profile-numbers">
      <span><b>{done}</b> done</span>{' '}
      <span><b>{traditions.length - done}</b> to go</span>
      {oldest && (
        <>
          {' '}
          <span>started <b>{new Date(oldest.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</b></span>
        </>
      )}
    </p>
  );
}

function Row({ to, icon, end, children }) {
  return (
    <li>
      <Link to={to} className="row">
        {icon}
        {children}
        <span className="row-end">
          {end}
          <ChevronIcon />
        </span>
      </Link>
    </li>
  );
}

function Profile() {
  const { user, logout } = useSession();
  const [traditions, setTraditions] = useState(null);
  const [entries, setEntries] = useState(null);
  const [logoutError, setLogoutError] = useState('');
  const student = user.role === 'student';

  useEffect(() => {
    if (!student) return;
    api.get('/traditions')
      .then((response) => setTraditions(response.data))
      .catch((err) => console.error('Error fetching traditions:', err));
    api.get('/entries')
      .then((response) => setEntries(response.data.entries))
      .catch((err) => console.error('Error fetching entries:', err));
  }, [student]);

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
          <div className="profile-who">
            <Avatar user={user} />
            <div>
              <h1 className="profile-name">{user.first_name} {user.last_name}</h1>
              <p className="profile-handle">@{user.username} · Class of {user.graduation_year}</p>
            </div>
          </div>
          {traditions && entries && <Numbers traditions={traditions} entries={entries} />}
        </header>

        {student && (
          <>
            <h2 className="group-label">Your traditions</h2>
            <ul className="rows">
              <Row
                to="/profile/photos"
                icon={<PhotosIcon />}
                end={entries && (
                  <>
                    {entries.length > 0 && (
                      <span className="profile-stack">
                        {entries.slice(0, 3).map((entry) => (
                          <img key={entry.entry_id} src={photoUrl(entry.photo, 'thumb')} alt="" />
                        ))}
                      </span>
                    )}
                    {entries.length}
                  </>
                )}
              >
                Photos
              </Row>
              <Row to="/profile/collage" icon={<CollageIcon />}>Collage</Row>
            </ul>
          </>
        )}

        <h2 className="group-label">Account</h2>
        <ul className="rows">
          <Row to="/profile/details" icon={<PenIcon />}>Edit details</Row>
          <Row to="/profile/password" icon={<LockIcon />}>Change password</Row>
        </ul>

        <h2 className="group-label">Help us</h2>
        <ul className="rows">
          <Row to="/suggest" icon={<IdeaIcon />}>Suggest a tradition</Row>
          {student && <Row to="/feedback" icon={<MessageIcon />}>Send feedback</Row>}
        </ul>

        <button type="button" className="row row-danger profile-logout" onClick={handleLogout}>
          <LogOutIcon />
          Log out
        </button>
        {logoutError && <p className="form-error" role="alert">{logoutError}</p>}
      </div>
    </DashboardShell>
  );
}

export default Profile;
