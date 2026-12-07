import React, { useState } from 'react';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import './Feedback.css';

function Feedback() {
  const [formData, setFormData] = useState({
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      await api.post('/feedback', formData);

      setMessage({
        type: 'success',
        text: 'Thank you for your feedback! We appreciate your input.',
      });

      // Reset form
      setFormData({
        subject: '',
        message: '',
      });
    } catch (error) {
      console.error('Submit feedback error:', error);
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to submit feedback. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell>
      <div className="feedback-container">
        <div className="feedback-header">
          <h1>Submit Feedback</h1>
          <p>Help us improve the UNC Charlotte tradition tracking experience by sharing your thoughts, suggestions, or reporting issues.</p>
        </div>

        <form className="feedback-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="subject">Subject *</label>
            <input
              type="text"
              id="subject"
              name="subject"
              value={formData.subject}
              onChange={handleInputChange}
              maxLength="100"
              placeholder="Brief description of your feedback"
              required
            />
            <small className="char-count">{formData.subject.length}/100 characters</small>
          </div>

          <div className="form-group">
            <label htmlFor="message">Message *</label>
            <textarea
              id="message"
              name="message"
              value={formData.message}
              onChange={handleInputChange}
              maxLength="1000"
              placeholder="Please provide detailed feedback..."
              rows="6"
              required
            />
            <small className="char-count">{formData.message.length}/1000 characters</small>
          </div>

          {message.text && (
            <div className={`message ${message.type}`}>
              {message.text}
            </div>
          )}

          <button
            type="submit"
            className="submit-feedback-btn"
            disabled={submitting}
          >
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>
      </div>
    </DashboardShell>
  );
}

export default Feedback;