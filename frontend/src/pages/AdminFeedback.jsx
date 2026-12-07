import React, { useState, useEffect } from 'react';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import './AdminFeedback.css';

function AdminFeedback() {
  const [loading, setLoading] = useState(true);

  const [feedback, setFeedback] = useState([]);
  const [message, setMessage] = useState({ type: '', text: '' });

  const loadFeedback = async () => {
    try {
      const response = await api.get('/feedback');
      setFeedback(response.data.feedback);
    } catch (error) {
      console.error('Load feedback error:', error);
      setMessage({
        type: 'error',
        text: 'Failed to load feedback.',
      });
    }
  };

  useEffect(() => {
    const init = async () => {
      await loadFeedback();
      setLoading(false);
    };
    init();
  }, []);

  const handleStatusChange = async (feedbackId, newStatus) => {
    try {
      await api.patch(`/feedback/${feedbackId}/status`, { status: newStatus });
      await loadFeedback(); // Refresh the list
      setMessage({
        type: 'success',
        text: 'Feedback status updated successfully.',
      });
    } catch (error) {
      console.error('Update status error:', error);
      setMessage({
        type: 'error',
        text: 'Failed to update feedback status.',
      });
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'unread': return 'status-unread';
      case 'read': return 'status-read';
      default: return 'status-unread';
    }
  };

  if (loading) {
    return (
      <DashboardShell>
        <div className="admin-feedback-loading">Loading...</div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell>
      <div className="admin-feedback-container">
        <div className="admin-feedback-header">
          <h1>Feedback Management</h1>
          <p>Review student feedback submissions.</p>
        </div>

        {message.text && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        <div className="feedback-list">
          {feedback.length === 0 ? (
            <div className="no-feedback">
              <p>No feedback submissions yet.</p>
            </div>
          ) : (
            feedback.map((item) => (
              <div key={item.feedback_id} className="feedback-item">
                <div className="feedback-header-row">
                  <div className="feedback-meta">
                    <span className="student-name">
                      {item.user.first_name} {item.user.last_name} ({item.user.username})
                    </span>
                    <span className="submitted-date">
                      {formatDate(item.submitted_at)}
                    </span>
                  </div>
                  <div className="feedback-actions">
                    <select
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.feedback_id, e.target.value)}
                      className={`status-select ${getStatusBadgeClass(item.status)}`}
                    >
                      <option value="unread">Unread</option>
                      <option value="read">Read</option>
                    </select>
                  </div>
                </div>

                <div className="feedback-content">
                  <h3 className="feedback-subject">{item.subject}</h3>
                  <p className="feedback-message">{item.message}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </DashboardShell>
  );
}

export default AdminFeedback;
