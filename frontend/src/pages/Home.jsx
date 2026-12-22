import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api, { photoUrl } from '../api';
import DashboardShell from '../components/DashboardShell';
import Dialog from '../components/Dialog';
import { CheckIcon, SearchIcon, SlidersIcon } from '../components/icons';
import { TAG_LABELS, matches, tagNames } from '../traditions';
import './Home.css';

const tagLine = (tradition) => tagNames(tradition).map((tag) => TAG_LABELS[tag]).join(' · ');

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

function Ring({ done, total }) {
  return (
    <div className="ring">
      <svg viewBox="0 0 68 68" aria-hidden="true">
        <circle className="ring-track" cx="34" cy="34" r="30" />
        {done > 0 && (
          <circle className="ring-arc" cx="34" cy="34" r="30" pathLength="100" strokeDasharray={`${(done / total) * 100} 100`} />
        )}
      </svg>
      <span aria-hidden="true">{done}/{total}</span>
      <span className="visually-hidden">{done} of {total} done</span>
    </div>
  );
}

function Home() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchTags, setSearchTags] = useState([]);
  const [view, setView] = useState('all');
  const [filtering, setFiltering] = useState(false);
  // Both stay null until they answer, so nothing claims the list is empty or counts too early.
  const [traditions, setTraditions] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [entries, setEntries] = useState(null);
  const [picked, setPicked] = useState(null);
  // The Log sheet in the shell sends a student here with the tradition they chose.
  const { state } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/traditions')
      .then((response) => setTraditions(response.data))
      .catch((err) => {
        console.error('Error fetching traditions:', err);
        setLoadFailed(true);
      });
  }, []);

  useEffect(() => {
    api.get('/entries')
      .then((response) => setEntries(response.data.entries))
      .catch((err) => console.error('Error fetching entries:', err));
  }, []);

  const entryFor = (tradition) => entries?.find((e) => e.tradition_id === tradition.tradition_id);

  const toggleTag = (tag) => {
    setSearchTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSearchTags([]);
  };

  const closeDetail = () => {
    setPicked(null);
    if (state?.log) navigate('/home', { replace: true });
  };

  const term = searchTerm.trim();
  const inView = (tradition) => view === 'all' || (view === 'done') === Boolean(entryFor(tradition));
  const shown = traditions?.filter((tradition) => inView(tradition) && matches(tradition, term, searchTags));
  const listedTags = Object.keys(TAG_LABELS).filter((tag) => traditions?.some((t) => tagNames(t).includes(tag)));
  const activeId = picked ?? state?.log;
  const active = traditions?.find((t) => t.tradition_id === activeId);

  // The list holds active traditions only, so an entry for a retired one is not counted.
  const counted = traditions?.length > 0 && entries;
  const total = traditions?.length;
  const done = counted && traditions.filter(entryFor).length;
  const views = [
    ['all', 'All', total],
    ['todo', 'To do', total - done],
    ['done', 'Done', done],
  ];

  let empty = null;
  if (term) empty = <>&quot;{term}&quot; not found.</>;
  else if (searchTags.length > 0) empty = 'Nothing matches those tags.';
  else if (view === 'done') empty = 'Nothing logged yet.';
  else if (view === 'todo') empty = `Nothing left. All ${total} done.`;

  return (
    <DashboardShell>
      <header className="home-header">
        <div className="home-heading">
          <div>
            <h1 className="home-title">Traditions</h1>
            {counted && <p className="home-left">{done === total ? 'All done.' : `${total - done} to go`}</p>}
          </div>
          {counted && <Ring done={done} total={total} />}
        </div>

        <div className="home-search">
          <SearchIcon />
          <input
            type="search"
            aria-label="Search traditions"
            placeholder="Search traditions"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <button
            type="button"
            className="home-filter"
            aria-label={searchTags.length > 0 ? `Filter by tag, ${searchTags.length} selected` : 'Filter by tag'}
            onClick={() => setFiltering(true)}
          >
            <SlidersIcon />
            {searchTags.length > 0 && <span className="home-filter-count">{searchTags.length}</span>}
          </button>
        </div>
      </header>

      <div className="home-views" role="radiogroup" aria-label="Show">
        {views.map(([value, label, count]) => (
          <label key={value}>
            <input type="radio" name="view" checked={view === value} onChange={() => setView(value)} />
            {label}{counted && ` ${count}`}
          </label>
        ))}
      </div>

      {loadFailed && <p className="home-empty">Couldn&apos;t load the traditions.</p>}
      {traditions?.length === 0 && <p className="home-empty">No traditions available yet.</p>}
      {traditions?.length > 0 && shown.length === 0 && (
        <div className="home-empty">
          <p>{empty}</p>
          {(term || searchTags.length > 0) && (
            <button type="button" className="button button-quiet" onClick={clearFilters}>Clear filters</button>
          )}
        </div>
      )}

      <ul className="home-grid">
        {shown?.map((item) => {
          const entry = entryFor(item);
          return (
            <li key={item.tradition_id}>
              <button type="button" className="tile" onClick={() => setPicked(item.tradition_id)}>
                <span className={entry ? 'tile-photo tile-done' : 'tile-photo'}>
                  <img src={entry ? photoUrl(entry.photo, 'thumb') : item.image} alt="" loading="lazy" />
                  {entry && (
                    <span className="tile-badge">
                      <CheckIcon />
                      <span className="visually-hidden">Done</span>
                    </span>
                  )}
                </span>
                <span className="tile-title">{item.title}</span>
                <span className="tile-line">
                  {entry
                    ? new Date(entry.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                    : TAG_LABELS[tagNames(item)[0]]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {filtering && (
        <Dialog label="Filter by tag" onClose={() => setFiltering(false)}>
          <div className="filter">
            <h2 className="filter-title">Filter by tag</h2>
            <div className="filter-tags">
              {listedTags.map((tag) => {
                const pressed = searchTags.includes(tag);
                return (
                  <button key={tag} type="button" className="filter-tag" aria-pressed={pressed} onClick={() => toggleTag(tag)}>
                    {pressed && <CheckIcon />}
                    {TAG_LABELS[tag]}
                  </button>
                );
              })}
            </div>
            <div className="filter-actions">
              <button type="button" className="button button-quiet" onClick={() => setSearchTags([])}>Clear</button>
              <button type="button" className="button" onClick={() => setFiltering(false)}>Show {shown?.length ?? 0}</button>
            </div>
          </div>
        </Dialog>
      )}

      {active && (
        <Dialog label={active.title} onClose={closeDetail}>
          <TraditionDetail
            tradition={active}
            entry={entryFor(active)}
            onLogged={(entry) => setEntries((prev) => [entry, ...(prev ?? [])])}
          />
        </Dialog>
      )}
    </DashboardShell>
  );
}

export default Home;
