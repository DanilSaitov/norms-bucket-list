import { Link } from 'react-router-dom';
import DashboardShell from '../components/DashboardShell';
import './StaffDashboard.css';

function StaffDashboard() {
  return (
    <DashboardShell>
      <div className="staff-dashboard">
        <section className="staff-dashboard__hero">
          <p className="staff-dashboard__eyebrow">Admin Dashboard</p>
          <h1>Admin workspace</h1>
          <p>
            Manage traditions, suggestions and feedback.
          </p>
        </section>

        <section className="staff-dashboard__cards">
          <Link to="/admin/suggestions" className="staff-card">
            <span className="staff-card__label">Content moderation</span>
            <strong>Tradition Suggestions</strong>
            <span>Approve or deny user-submitted tradition ideas.</span>
          </Link>

          <Link to="/admin/manage-traditions" className="staff-card">
            <span className="staff-card__label">Content management</span>
            <strong>Manage Traditions</strong>
            <span>Add, edit, retire or restore traditions.</span>
          </Link>

          <Link to="/admin/feedback" className="staff-card">
            <span className="staff-card__label">Student support</span>
            <strong>Feedback Inbox</strong>
            <span>Read questions and issues from students.</span>
          </Link>
        </section>
      </div>
    </DashboardShell>
  );
}

export default StaffDashboard;