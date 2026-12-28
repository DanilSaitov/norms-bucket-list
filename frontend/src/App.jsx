// Main App Component
// Sets up routing for the entire application

import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { SessionContext, useSession, useSessionState } from './session';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Home from './pages/Home';
import Landing from './pages/Landing';
import Profile from './pages/Profile';
import Photos, { Photo } from './pages/Photos';
import Collage from './pages/Collage';
import EditDetails, { ChangePassword } from './pages/Account';
import SuggestTradition, { Feedback } from './pages/HelpUs';
import AdminTraditions from './pages/AdminTraditions';
import EditTradition from './pages/EditTradition';
import Inbox, { InboxFeedback, InboxSuggestion } from './pages/Inbox';

// Without a role, any signed-in user may pass. Every signed-in page re-reads the session, as another
// tab may have signed out or in as someone else; a different account remounts the page.
function Guard({ role }) {
  const { user, failed, refresh } = useSession();
  const { pathname } = useLocation();

  useEffect(() => {
    refresh();
  }, [pathname, refresh]);

  if (failed) {
    return (
      <div className="loading">
        <p>Couldn&apos;t reach the server.</p>
        <button type="button" className="button button-quiet" onClick={refresh}>Try again</button>
      </div>
    );
  }
  if (user === undefined) return <div className="loading">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/home'} replace />;
  return <Outlet key={user.user_id} />;
}

// A new screen starts at the top; the browser's back and forward (POP) keep the position it restores.
function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return null;
}

function App() {
  const session = useSessionState();

  return (
    <SessionContext.Provider value={session}>
      <Router>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route element={<Guard role="student" />}>
            <Route path="/home" element={<Home />} />
            <Route path="/feedback" element={<Feedback />} />
            <Route path="/profile/photos" element={<Photos />} />
            <Route path="/profile/photos/:entryId" element={<Photo />} />
            <Route path="/profile/collage" element={<Collage />} />
          </Route>

          <Route element={<Guard />}>
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/details" element={<EditDetails />} />
            <Route path="/profile/password" element={<ChangePassword />} />
            <Route path="/suggest" element={<SuggestTradition />} />
          </Route>

          <Route element={<Guard role="admin" />}>
            <Route path="/admin" element={<AdminTraditions />} />
            <Route path="/admin/traditions/new" element={<EditTradition />} />
            <Route path="/admin/traditions/:traditionId" element={<EditTradition />} />
            <Route path="/admin/inbox" element={<Inbox />} />
            <Route path="/admin/inbox/suggestions/:suggestionId" element={<InboxSuggestion />} />
            <Route path="/admin/inbox/feedback/:feedbackId" element={<InboxFeedback />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </SessionContext.Provider>
  );
}

export default App;
