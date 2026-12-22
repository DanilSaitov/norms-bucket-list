import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { photoUrl } from '../api';
import DashboardShell from '../components/DashboardShell';
import ScreenBar from '../components/ScreenBar';
import { EntryActions } from '../components/TraditionDetail';
import useMounted from '../useMounted';
import './Photos.css';

function Photos() {
  const [entries, setEntries] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    api.get('/entries')
      .then((response) => setEntries(response.data.entries))
      .catch((err) => {
        console.error('Error fetching entries:', err);
        setLoadFailed(true);
      });
  }, []);

  // Entries come newest first, so each month's run is consecutive.
  const months = [];
  for (const entry of entries ?? []) {
    const month = new Date(entry.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (months.at(-1)?.month !== month) months.push({ month, entries: [] });
    months.at(-1).entries.push(entry);
  }

  return (
    <DashboardShell>
      <div className="photos">
        <ScreenBar back="/profile" title="Photos">
          {entries && <span className="photos-count">{entries.length} {entries.length === 1 ? 'photo' : 'photos'}</span>}
        </ScreenBar>

        {loadFailed && <p className="photos-empty">Couldn&apos;t load your photos.</p>}
        {entries?.length === 0 && <p className="photos-empty">No photos yet. Log a tradition and it shows up here.</p>}
        {months.map(({ month, entries: inMonth }) => (
          <section key={month}>
            <h2 className="group-label">{month}</h2>
            <ul className="photos-grid">
              {inMonth.map((entry) => (
                <li key={entry.entry_id}>
                  <Link to={`/profile/photos/${entry.entry_id}`} aria-label={`${entry.tradition.title}, ${new Date(entry.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}>
                    <img src={photoUrl(entry.photo, 'thumb')} alt="" loading="lazy" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}

function EntryScreen({ entryId }) {
  const navigate = useNavigate();
  // undefined until the entries answer, then the entry or null.
  const [entry, setEntry] = useState(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const mounted = useMounted();

  useEffect(() => {
    api.get('/entries')
      .then((response) => setEntry(response.data.entries.find((e) => String(e.entry_id) === entryId) ?? null))
      .catch((err) => {
        console.error('Error fetching entries:', err);
        setLoadFailed(true);
      });
  }, [entryId]);

  // Someone who left by the back button while a request was out is not brought back here.
  const changed = (next) => {
    if (mounted.current) setEntry(next);
  };
  // This address no longer leads anywhere, so it is replaced and the back button skips it.
  const removed = () => {
    if (mounted.current) navigate('/profile/photos', { replace: true });
  };

  return (
    <DashboardShell busy={busy}>
      <div className="photo">
        <ScreenBar back="/profile/photos" title="Photos" busy={busy} />

        {entry === undefined && !loadFailed && <p className="loading">Loading...</p>}
        {loadFailed && <p className="photos-empty">Couldn&apos;t load the photo.</p>}
        {entry === null && <p className="photos-empty">Not found.</p>}
        {entry && (
          <>
            <div className="photo-frame">
              <img src={photoUrl(entry.photo)} alt="Your photo" />
            </div>
            <h2 className="photo-title">{entry.tradition.title}</h2>
            <p className="photo-date">Logged {new Date(entry.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</p>
            <div className="photo-actions">
              <EntryActions entry={entry} onChange={changed} onRemove={removed} onBusy={setBusy} />
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}

// Keyed on the id, so another entry's address starts afresh rather than showing the last one.
export function Photo() {
  const { entryId } = useParams();
  return <EntryScreen key={entryId} entryId={entryId} />;
}

export default Photos;
