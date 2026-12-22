import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useSession } from '../session';
import LogSheet from './LogSheet';
import { CameraIcon, ChecklistIcon, CompletedIcon, HomeIcon, IdeaIcon, MessageIcon, PersonIcon } from './icons';
import './DashboardShell.css';

const studentTabs = [
  { to: '/home', label: 'Traditions', icon: <ChecklistIcon /> },
  { to: '/completed', label: 'Completed', icon: <CompletedIcon /> },
  { to: '/suggest', label: 'Suggest', icon: <IdeaIcon /> },
  { to: '/profile', label: 'Profile', icon: <PersonIcon /> },
];

const adminTabs = [
  { to: '/admin', label: 'Home', icon: <HomeIcon /> },
  { to: '/admin/manage-traditions', label: 'Traditions', icon: <ChecklistIcon /> },
  { to: '/admin/suggestions', label: 'Suggestions', icon: <IdeaIcon /> },
  { to: '/admin/feedback', label: 'Feedback', icon: <MessageIcon /> },
  { to: '/profile', label: 'Profile', icon: <PersonIcon /> },
];

function DashboardShell({ children }) {
  const { user } = useSession();
  const [logging, setLogging] = useState(false);
  const student = user.role !== 'admin';

  return (
    <>
      <header className="shell-bar">
        <span className="shell-brand">Norm&apos;s Bucket List</span>
        <nav className="shell-tabs" aria-label="Main">
          {(student ? studentTabs : adminTabs).map((tab) => (
            <NavLink key={tab.to} to={tab.to} end className="shell-tab">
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
      {logging && <LogSheet onClose={() => setLogging(false)} />}
    </>
  );
}

export default DashboardShell;
