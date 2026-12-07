// Home Page Component
// Main page after user logs in
// Currently a placeholder - will eventually show bucket list challenges

import { useState, useEffect } from 'react';
import api, { photoUrl } from '../api';
import DashboardShell from '../components/DashboardShell';
import './Home.css';

// Tag color mapping (can be extended)
const TAG_COLORS = {
  sports: '#00703c',
  academic: '#1e88e5',
  social: '#e65100',
  club: '#6d4c41',
  engagement: '#c62828',
  landmark: '#ad1457',
  food: '#fbc02d',
  event: '#3949ab',
  oncampus: '#388e3c',
  offcampus: '#00838f',
  datesensitive: '#5e35b1',
  misc: '#757575',
};

function TagBadge({ tag }) {
  const color = TAG_COLORS[tag] || '#888';
  return (
    <span
      className="tradition-tag-badge"
      style={{
        backgroundColor: color,
      }}
    >
      {tag}
    </span>
  );
}

function pickRandomTraditions(items, count = 3) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, Math.min(count, shuffled.length));
}

function Home() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchTags, setSearchTags] = useState([]);
  const [traditions, setTraditions] = useState([]);
  const [featuredTraditions, setFeaturedTraditions] = useState([]);
  const [activeTradition, setActiveTradition] = useState(null);
  const [entries, setEntries] = useState([]);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [logError, setLogError] = useState('');
  const entry = activeTradition
    && entries.find((e) => e.tradition_id === activeTradition.tradition_id);

  useEffect(() => {
    let cancelled = false;

    api.get('/traditions', { params: { search: searchTerm, tags: searchTags.join(',') } })
      .then((response) => {
        if (cancelled) return;
        setTraditions(response.data);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Error fetching traditions:', err);
        setTraditions([]);
      });

    return () => {
      cancelled = true;
    };
  }, [searchTerm, searchTags]);

  useEffect(() => {
    api.get('/entries')
      .then((response) => setEntries(response.data.entries))
      .catch((err) => console.error('Error fetching entries:', err));
  }, []);

  useEffect(() => {
    setFeaturedTraditions(pickRandomTraditions(traditions, 3));
  }, [traditions]);

  const handleViewDetails = (item) => {
    setActiveTradition(item);
    setIsDetailsOpen(true);
    setPhoto(null);
    setNote('');
    setLogError('');
  };

  const closeDetails = () => {
    setIsDetailsOpen(false);
    setActiveTradition(null);
    setPhoto(null);
    setNote('');
    setLogError('');
  };

  const handleLog = async (e) => {
    e.preventDefault();
    if (!photo) {
      setLogError('Add a photo.');
      return;
    }

    setSubmitting(true);
    setLogError('');

    try {
      const formData = new FormData();
      formData.append('tradition_id', activeTradition.tradition_id);
      formData.append('photo', photo);
      formData.append('note', note);

      const response = await api.post('/entries', formData);

      setEntries((prev) => [response.data.entry, ...prev]);
      setPhoto(null);
      setNote('');
    } catch (err) {
      console.error('Error logging tradition:', err);
      setLogError(err?.response?.data?.error || 'Could not log it. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell>
      <section className="home-search-row">
        <div className="search-input-container">
          <input
            type="text"
            placeholder="Search traditions..."
            value={searchTerm}
            onChange={(e) => {
              const nextValue = e.target.value;
              setSearchTerm(nextValue);
            }}
          />
          <details style={{color: "#333"}}>
          <summary>Select tags (with control + click)</summary>
          <select
            name="searchTags"
            value={searchTags}
            multiple={true}
            onChange={(e) => {
                const val = Array.from(e.target.selectedOptions, o => o.value);
                setSearchTags(val);
                console.log(searchTags);
            }}
          >
            <option value=""> -- none -- </option>
            <option value="sports">sports</option>
            <option value="academic">academic</option>
            <option value="social">social</option>
            <option value="club">club</option>
            <option value="engagement">engagement</option>
            <option value="landmark">landmark</option>
            <option value="food">food</option>
            <option value="event">event</option>
            <option value="oncampus">oncampus</option>
            <option value="offcampus">offcampus</option>
            <option value="datesensitive">datesensitive</option>
            <option value="misc">misc</option>
          </select>
          </details>
        </div>
      </section>

      {!searchTerm && featuredTraditions.length > 0 && (
        <section className="featured-traditions-widget">
          <div className="featured-traditions-widget__header">
            <h2>Weekly Featured Traditions</h2>
          </div>
          <div className="featured-traditions-widget__list">
            {featuredTraditions.map((item, index) => {
              return (
                <article
                  key={item.tradition_id ?? item.id ?? `featured-${index}`}
                  className="featured-tradition-card"
                >
                  <button
                    type="button"
                    className="featured-tradition-card__media-button"
                    onClick={() => handleViewDetails(item)}
                    aria-label={`View details for ${item.title || 'tradition'}`}
                  >
                    <img
                      src={item.image}
                      alt={item.title ? `${item.title}` : 'Tradition'}
                    />
                  </button>
                  <div className="featured-tradition-card__body">
                    {item.description && <p>{item.description}</p>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="home-traditions-grid" id="traditions">
        {searchTerm && traditions.length === 0 && (
          <p className="traditions-empty">&quot;{searchTerm}&quot; not found.</p>
        )}

        {!searchTerm && traditions.length === 0 && (
          <p className="traditions-empty">No traditions available yet.</p>
        )}

        {traditions.map((item, index) => {
          const displayTags = Array.isArray(item.tags)
            ? item.tags.map((t) => (t?.tag || t)).filter(Boolean)
            : [];

          return (
          <article key={item.tradition_id ?? item.id ?? `t-${index}`} className="home-tradition-card">
            <div className="home-tradition-card__media">
              <img
                src={item.image}
                alt={item.title ? `${item.title}` : 'Tradition'}
              />
            </div>
            <div className="home-tradition-card__body">
              <h3>{item.title}</h3>
              {item.description && <p>{item.description}</p>}
              {displayTags.length > 0 && (
                <div className="home-tradition-tags-row">
                  {displayTags.map((tag, i) => (
                    <TagBadge key={`${tag}-${i}`} tag={tag} />
                  ))}
                </div>
              )}
              <button
                type="button"
                className="complete-btn"
                onClick={() => handleViewDetails(item)}
              >
                View Details
              </button>
            </div>
          </article>
          );
        })}
      </section>

      {isDetailsOpen && activeTradition && (
        <div className="home-modal-backdrop" onClick={closeDetails} data-testid="tradition-modal-backdrop">
          <div className="home-modal" onClick={(e) => e.stopPropagation()} data-testid="tradition-modal-content">
            <button type="button" className="home-modal-close" onClick={closeDetails}>
              ×
            </button>

            <div className="home-modal-banner">
              <img
                src={activeTradition.image}
                alt={activeTradition.title ? `${activeTradition.title}` : 'Tradition'}
              />
            </div>

            <div className="home-modal-content">
              <div className="home-modal-layout">
                <div className="home-modal-left">
                  <h2>{activeTradition.title}</h2>

                  <div className="home-tradition-tags-row">
                    {(() => {
                      const detailTags = (Array.isArray(activeTradition.tags) ? activeTradition.tags : [])
                        .map((t) => (t?.tag || t))
                        .filter(Boolean);
                      return detailTags.map((tag, i) => (
                        <TagBadge key={`${tag}-${i}`} tag={tag} />
                      ));
                    })()}
                  </div>

                  {activeTradition.description && (
                    <p className="home-modal-description">{activeTradition.description}</p>
                  )}
                </div>

                <div className="home-modal-right">
                  {entry ? (
                    <div className="home-submitted-preview">
                      <h4>Logged {new Date(entry.created_at).toLocaleDateString()}</h4>
                      <img
                        className="home-submitted-preview__image"
                        src={photoUrl(entry.photo)}
                        alt="Your photo"
                      />
                      {entry.note && <p className="home-submitted-preview__text">{entry.note}</p>}
                    </div>
                  ) : (
                    <form className="home-submission-form" onSubmit={handleLog}>
                      <label htmlFor="entry-photo">Photo</label>
                      <input
                        id="entry-photo"
                        type="file"
                        accept="image/*"
                        onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                      />

                      <label htmlFor="entry-note">Note (optional)</label>
                      <textarea
                        id="entry-note"
                        rows={5}
                        maxLength={500}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                      />

                      {logError && <p className="home-submission-error">{logError}</p>}

                      <div className="home-submission-actions">
                        <button type="submit" className="complete-btn" disabled={submitting}>
                          {submitting ? 'Logging...' : 'Log it'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

export default Home;
