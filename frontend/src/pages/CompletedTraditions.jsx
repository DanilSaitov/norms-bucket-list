import { useState, useEffect } from 'react';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import './CompletedTraditions.css';

function formatDateTime(value) {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleString();
}

function CompletedTraditions() {
  const [loading, setLoading] = useState(true);
  const [completedTraditions, setCompletedTraditions] = useState([]);

  useEffect(() => {
    api.get('/entries')
      .then((response) => setCompletedTraditions(response.data.entries))
      .catch((err) => console.error('Error fetching entries:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <DashboardShell>
      <section className="completed-page" id="completed-traditions">
        <h2 className="completed-page__title">Completed Traditions</h2>
        {completedTraditions.length === 0 ? (
          <p className="completed-page__empty">You haven’t completed any traditions yet.</p>
        ) : (
          <div className="completed-page__list">
            {completedTraditions.map((item) => (
              <article key={item.entry_id} className="completed-page__card">
                {item.tradition?.image && (
                  <div className="completed-page__card-media">
                    <img src={item.tradition.image} alt={item.tradition.title || 'Tradition'} />
                  </div>
                )}
                <div className="completed-page__card-body">
                  <h3>{item.tradition?.title || 'Untitled Tradition'}</h3>
                  <p><strong>Logged:</strong> {formatDateTime(item.created_at)}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </DashboardShell>
  );
}

export default CompletedTraditions;
