import React, { useState } from 'react';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import './SuggestTradition.css';

function SuggestTradition() {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!formData.title.trim() || !formData.description.trim()) {
      setMessage({ type: 'error', text: 'Please fill in all required fields.' });
      return;
    }

    setSubmitting(true);

    try {
      await api.post('/traditions/suggestions', {
        title: formData.title.trim(),
        description: formData.description.trim(),
      });

      setMessage({
        type: 'success',
        text: 'Your tradition suggestion has been submitted! It will be reviewed by an administrator.'
      });

      setFormData({ title: '', description: '' });

    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || 'Failed to submit tradition suggestion.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell>
      <div className="suggest-page">
        <header className="suggest-page__header">
          <h1 className="suggest-page__title">Suggest a Tradition</h1>
          <p className="suggest-page__subtitle">
            Have an idea for a new tradition? Submit it here and our administrators will review it.
            All suggestions help make our campus community stronger!
          </p>
        </header>

        <form className="suggest-form" onSubmit={handleSubmit}>
          {message.text && (
            <div className={`suggest-alert suggest-alert--${message.type}`} role="status">
              {message.text}
            </div>
          )}

          <div className="suggest-section">
            <label className="suggest-field">
              <span className="suggest-field__label">
                Tradition Title <span className="required">*</span>
              </span>
              <input
                className="suggest-field__input"
                type="text"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                maxLength={255}
                placeholder="e.g., Midnight Breakfast at the Social 704"
                required
              />
            </label>

            <label className="suggest-field">
              <span className="suggest-field__label">
                Description <span className="required">*</span>
              </span>
              <textarea
                className="suggest-field__textarea"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                maxLength={1000}
                placeholder="Describe what this tradition involves, when it happens, and why it's meaningful..."
                rows={4}
                required
              />
            </label>
          </div>

          <div className="suggest-actions">
            <button
              type="submit"
              className="suggest-submit-btn"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Submit Tradition Suggestion'}
            </button>
          </div>
        </form>
      </div>
    </DashboardShell>
  );
}

export default SuggestTradition;