import { NavLink } from 'react-router-dom';
import { useSession } from '../session';
import { ChecklistIcon, CompletedIcon, HomeIcon, IdeaIcon, MessageIcon, PersonIcon } from './icons';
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
  const tabs = user.role === 'admin' ? adminTabs : studentTabs;

  return (
    <>
      <header className="shell-bar">
        <span className="shell-brand">Norm&apos;s Bucket List</span>
        <nav className="shell-tabs" aria-label="Main">
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end className="shell-tab">
              {tab.icon}
              <span>{tab.label}</span>
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="shell-main">{children}</main>
    </>
  );
}

export default DashboardShell;
