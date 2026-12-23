import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSession } from '../session';
import LogSheet from './LogSheet';
import { CameraIcon, ChecklistIcon, IdeaIcon, MessageIcon, PersonIcon } from './icons';
import './DashboardShell.css';

const studentTabs = [
  { to: '/home', label: 'Traditions', icon: <ChecklistIcon /> },
  { to: '/profile', label: 'Profile', icon: <PersonIcon /> },
];

const adminTabs = [
  // A tab stays current on the screens under its address, or under `under` if it has one: the list is
  // /admin itself, so its tab must not claim the suggestions and feedback under /admin too.
  { to: '/admin', under: '/admin/traditions', label: 'Traditions', icon: <ChecklistIcon /> },
  { to: '/admin/suggestions', label: 'Suggestions', icon: <IdeaIcon /> },
  { to: '/admin/feedback', label: 'Feedback', icon: <MessageIcon /> },
  { to: '/profile', label: 'Profile', icon: <PersonIcon /> },
];

// Home passes onLogged to take in an entry logged from the Log sheet; any other page goes to Home, which
// loads it fresh. A screen passes busy while its request is out, so that the tabs cannot take the user away.
function DashboardShell({ children, onLogged, busy }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [logging, setLogging] = useState(false);
  const student = user.role !== 'admin';
  const current = (tab) => pathname === tab.to || pathname.startsWith(`${tab.under ?? tab.to}/`);

  return (
    <>
      <header className="shell-bar" inert={busy}>
        <span className="shell-brand">Norm&apos;s Bucket List</span>
        <nav className="shell-tabs" aria-label="Main">
          {(student ? studentTabs : adminTabs).map((tab) => (
            <Link key={tab.to} to={tab.to} className="shell-tab" aria-current={current(tab) ? 'page' : undefined}>
              {tab.icon}
              <span>{tab.label}</span>
            </Link>
          ))}
          {/* Last in the markup so keyboard order matches the top bar; on phones CSS moves it to the middle. */}
          {student && (
            <button type="button" className="shell-tab shell-log" onClick={() => setLogging(true)}>
              <CameraIcon />
              <span>Log</span>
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
