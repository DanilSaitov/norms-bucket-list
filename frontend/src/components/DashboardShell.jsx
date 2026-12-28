import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSession } from '../session';
import LogSheet from './LogSheet';
import { CameraIcon, ChecklistIcon, InboxIcon, PersonIcon } from './icons';
import './DashboardShell.css';

// Suggest and Feedback are opened from the profile, though their addresses are not under it.
const profileTab = { to: '/profile', under: ['/profile', '/suggest', '/feedback'], label: 'Profile', icon: <PersonIcon /> };

const studentTabs = [
  { to: '/home', label: 'Traditions', icon: <ChecklistIcon /> },
  profileTab,
];

const adminTabs = [
  // A tab stays current on its own address and on the screens at or under `under` (by default its
  // address): the list is /admin itself, so its tab must not claim the inbox under /admin too.
  { to: '/admin', under: ['/admin/traditions'], label: 'Traditions', icon: <ChecklistIcon /> },
  { to: '/admin/inbox', label: 'Inbox', icon: <InboxIcon /> },
  profileTab,
];

// Home passes onLogged to take in an entry logged from the Log sheet; any other page goes to Home, which
// loads it fresh. A screen passes busy while its request is out, so that the tabs cannot take the user away.
function DashboardShell({ children, onLogged, busy }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [logging, setLogging] = useState(false);
  const student = user.role !== 'admin';
  const current = (tab) => pathname === tab.to
    || (tab.under ?? [tab.to]).some((address) => pathname === address || pathname.startsWith(`${address}/`));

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
