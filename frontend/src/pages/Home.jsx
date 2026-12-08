import { useState, useEffect } from 'react';
import api, { photoUrl } from '../api';
import DashboardShell from '../components/DashboardShell';
import Dialog from '../components/Dialog';
import { CheckIcon } from '../components/icons';
import './Home.css';

const TAGS = [
  'sports', 'academic', 'social', 'club', 'engagement', 'landmark',
  'food', 'event', 'oncampus', 'offcampus', 'datesensitive', 'misc',
];

const tagLine = (tradition) => tradition.tags.map((t) => t.tag).join(' · ');

function DoneMark() {
  return (
    <span className="done-mark">
      <CheckIcon />
      Done
    </span>
  );
}

function TraditionDetail({ tradition, entry, onLogged }) {
  const [photo, setPhoto] = useState(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLog = async (e) => {
    e.preventDefault();
    if (!photo) {
      setError('Add a photo.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('tradition_id', tradition.tradition_id);
      formData.append('photo', photo);
      formData.append('note', note);

      const response = await api.post('/entries', formData);
      onLogged(response.data.entry);
    } catch (err) {
      console.error('Error logging tradition:', err);
      setError(err?.response?.data?.error || 'Could not log it. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <img className="detail-banner" src={tradition.image} alt="" />
      <div className="detail">
        <h2 className="detail-title">{tradition.title}</h2>
        <p className="detail-tags">{tagLine(tradition)}</p>
        <p className="detail-description">{tradition.description}</p>

        {entry ? (
          <section className="detail-entry">
            <p className="detail-entry-head">
              <DoneMark />
              {new Date(entry.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </p>
            <img className="detail-photo" src={photoUrl(entry.photo)} alt="Your photo" />
            {entry.note && <p className="detail-note">{entry.note}</p>}
          </section>
        ) : (
          <form className="detail-form" onSubmit={handleLog}>
            <label className="field">
              Photo
              <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
            </label>
            <label className="field">
              Note (optional)
              <textarea rows={4} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button" disabled={submitting}>
              {submitting ? 'Logging...' : 'Log it'}
            </button>
          </form>
        )}
      </div>
    </>
  );
}

function Home() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchTags, setSearchTags] = useState([]);
  // null until the first answer, so nothing claims the list is empty before it is known.
  const [traditions, setTraditions] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [entries, setEntries] = useState([]);
  const [active, setActive] = useState(null);

  useEffect(() => {
    let cancelled = false;

    api.get('/traditions', { params: { search: searchTerm, tags: searchTags.join(',') } })
      .then((response) => {
        if (cancelled) return;
        setTraditions(response.data);
        setLoadFailed(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Error fetching traditions:', err);
        setTraditions([]);
        setLoadFailed(true);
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

  const entryFor = (tradition) => entries.find((e) => e.tradition_id === tradition.tradition_id);

  const toggleTag = (tag) => {
    setSearchTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  return (
    <DashboardShell>
      <h1 className="home-title">Traditions</h1>

      <div className="home-filters">
        <input
          type="search"
          className="home-search"
          aria-label="Search traditions"
          placeholder="Search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <details className="home-tags">
          <summary>Filter by tag{searchTags.length > 0 && ` (${searchTags.length})`}</summary>
          <div className="home-tag-list">
            {TAGS.map((tag) => (
              <label key={tag} className="home-tag">
                <input type="checkbox" checked={searchTags.includes(tag)} onChange={() => toggleTag(tag)} />
                {tag}
              </label>
            ))}
          </div>
        </details>
      </div>

      {loadFailed ? (
        <p className="home-empty">Couldn&apos;t load the traditions.</p>
      ) : traditions?.length === 0 && (
        <p className="home-empty">
          {searchTerm && <>&quot;{searchTerm}&quot; not found.</>}
          {!searchTerm && (searchTags.length > 0 ? 'Nothing matches those tags.' : 'No traditions available yet.')}
        </p>
      )}

      <ul className="home-grid">
        {traditions?.map((item) => (
          <li key={item.tradition_id}>
            <button type="button" className="card" onClick={() => setActive(item)}>
              <span className="card-photo">
                <img src={item.image} alt="" loading="lazy" />
                {entryFor(item) && <DoneMark />}
              </span>
              <span className="card-title">{item.title}</span>
              <span className="card-tags">{tagLine(item)}</span>
            </button>
          </li>
        ))}
      </ul>

      {active && (
        <Dialog label={active.title} onClose={() => setActive(null)}>
          <TraditionDetail
            tradition={active}
            entry={entryFor(active)}
            onLogged={(entry) => setEntries((prev) => [entry, ...prev])}
          />
        </Dialog>
      )}
    </DashboardShell>
  );
}

export default Home;
