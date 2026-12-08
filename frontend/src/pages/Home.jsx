import { useState, useEffect } from 'react';
import api, { photoUrl } from '../api';
import DashboardShell from '../components/DashboardShell';
import Dialog from '../components/Dialog';
import { CheckIcon } from '../components/icons';
import './Home.css';

// Stored tag names stay as the API has them; this is how people read them. The order is the chips' order.
const TAG_LABELS = {
  oncampus: 'On campus',
  offcampus: 'Off campus',
  event: 'Events',
  social: 'Social',
  sports: 'Sports',
  academic: 'Academic',
  club: 'Clubs',
  engagement: 'Engagement',
  landmark: 'Landmarks',
  food: 'Food',
  datesensitive: 'Date sensitive',
  misc: 'Other',
};

const tagNames = (tradition) => tradition.tags.map((t) => t.tag);
const tagLine = (tradition) => tagNames(tradition).map((tag) => TAG_LABELS[tag]).join(' · ');

// The same reduction the server applies, so "On campus", "on-campus" and "oncampus" are one term.
const squash = (value) => value.toLowerCase().replace(/[\s_-]+/g, '');

// The server's rules (controllers/traditions.js): any selected tag, AND a term found in the title or
// description, or naming one of its tags. Here the term may also be the tag's label.
function matches(tradition, term, selected) {
  const names = tagNames(tradition);
  if (selected.length > 0 && !selected.some((tag) => names.includes(tag))) return false;
  if (!term) return true;

  const lower = term.toLowerCase();
  const asTag = squash(term);
  return tradition.title.toLowerCase().includes(lower)
    || tradition.description.toLowerCase().includes(lower)
    || names.some((tag) => tag === asTag || squash(TAG_LABELS[tag]) === asTag);
}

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
  // Both stay null until they answer, so nothing claims the list is empty or counts too early.
  const [traditions, setTraditions] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [entries, setEntries] = useState(null);
  const [active, setActive] = useState(null);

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

  const term = searchTerm.trim();
  const shown = traditions?.filter((tradition) => matches(tradition, term, searchTags));
  const listedTags = Object.keys(TAG_LABELS).filter((tag) => traditions?.some((t) => tagNames(t).includes(tag)));
  // The list holds active traditions only, so an entry for a retired one is not counted.
  const done = traditions && entries && traditions.filter(entryFor).length;

  return (
    <DashboardShell>
      <header className="home-header">
        <h1 className="home-title">Traditions</h1>
        {traditions?.length > 0 && entries && (
          <div className="home-progress">
            <p>{done} of {traditions.length} done</p>
            <span className="home-progress-bar" aria-hidden="true">
              <span style={{ width: `${(done / traditions.length) * 100}%` }} />
            </span>
          </div>
        )}
      </header>

      <input
        type="search"
        className="home-search"
        aria-label="Search traditions"
        placeholder="Search"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
      {listedTags.length > 0 && (
        <div className="home-chips" role="group" aria-label="Filter by tag">
          {listedTags.map((tag) => {
            const pressed = searchTags.includes(tag);
            return (
              <button key={tag} type="button" className="chip" aria-pressed={pressed} onClick={() => toggleTag(tag)}>
                <span className="chip-face">
                  {pressed && <CheckIcon />}
                  {TAG_LABELS[tag]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {loadFailed && <p className="home-empty">Couldn&apos;t load the traditions.</p>}
      {traditions?.length === 0 && <p className="home-empty">No traditions available yet.</p>}
      {traditions?.length > 0 && shown.length === 0 && (
        <div className="home-empty">
          <p>&quot;{term}&quot; not found.</p>
          <button type="button" className="button button-quiet" onClick={clearFilters}>Clear filters</button>
        </div>
      )}

      <ul className="home-grid">
        {shown?.map((item) => (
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
            onLogged={(entry) => setEntries((prev) => [entry, ...(prev ?? [])])}
          />
        </Dialog>
      )}
    </DashboardShell>
  );
}

export default Home;
