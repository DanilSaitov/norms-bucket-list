import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSession } from '../session';
import LogSheet from './LogSheet';
import { CameraIcon, ChecklistIcon, HomeIcon, IdeaIcon, MessageIcon, PersonIcon } from './icons';
import './DashboardShell.css';

const studentTabs = [
  { to: '/home', label: 'Traditions', icon: <ChecklistIcon /> },
  { to: '/profile', label: 'Profile', icon: <PersonIcon /> },
];

const adminTabs = [
  { to: '/admin', label: 'Home', icon: <HomeIcon /> },
  { to: '/admin/manage-traditions', label: 'Traditions', icon: <ChecklistIcon /> },
  { to: '/admin/suggestions', label: 'Suggestions', icon: <IdeaIcon /> },
  { to: '/admin/feedback', label: 'Feedback', icon: <MessageIcon /> },
  { to: '/profile', label: 'Profile', icon: <PersonIcon /> },
];

// Home passes onLogged to take in an entry logged from the Log sheet; any other page goes to Home, which
// loads it fresh. A screen passes busy while its request is out, so that the tabs cannot take the user away.
function DashboardShell({ children, onLogged, busy }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [logging, setLogging] = useState(false);
  const student = user.role !== 'admin';

  return (
    <>
      <header className="shell-bar" inert={busy}>
        <span className="shell-brand">Norm&apos;s Bucket List</span>
        <nav className="shell-tabs" aria-label="Main">
          {(student ? studentTabs : adminTabs).map((tab) => (
            // Profile stays marked on the screens under it; Home would otherwise be marked on every admin page.
            <NavLink key={tab.to} to={tab.to} end={tab.to === '/admin'} className="shell-tab">
              {tab.icon}
              <span>{tab.label}</span>
            </NavLink>
          ))}
          {/* Last in the markup so keyboard order matches the top bar; on phones CSS moves it to the middle. */}
          {student && (
            <button type="button" className="shell-log" onClick={() => setLogging(true)}>
              <span className="shell-log-mark"><CameraIcon /></span>
              Log
            </button>
          )}
        </nav>
      </header>
      <main className="shell-main">{children}</main>
      {logging && (
        <LogSheet
          onClose={() => setLogging(false)}
          onLogged={(entry) => {
            setLogging(false);
            if (onLogged) onLogged(entry);
            else navigate('/home');
          }}
        />
      )}
    </>
  );
}

export default DashboardShell;
