import { useEffect, useState } from 'react';
import api, { photoUrl } from '../api';
import { useSession } from '../session';
import DashboardShell from '../components/DashboardShell';
import Dialog from '../components/Dialog';
import ScreenBar from '../components/ScreenBar';
import './Collage.css';

function Collage() {
  const { user } = useSession();
  const [traditions, setTraditions] = useState(null);
  const [entries, setEntries] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    const failed = (err) => {
      console.error('Error fetching the collage:', err);
      setLoadFailed(true);
    };
    api.get('/traditions').then((response) => setTraditions(response.data)).catch(failed);
    // Entries come newest first; the board pins them in the order they happened.
    api.get('/entries').then((response) => setEntries(response.data.entries.toReversed())).catch(failed);
  }, []);

  const loaded = traditions && entries;
  const done = loaded && traditions.filter((t) => entries.some((e) => e.tradition_id === t.tradition_id)).length;

  let board;
  if (loadFailed) board = <p className="collage-failed">Couldn&apos;t load your photos.</p>;
  else if (!loaded) board = <p className="loading">Loading...</p>;
  else if (entries.length === 0) {
    board = (
      <div className="collage-board">
        <p className="collage-note">No pictures here yet. Go make some memories!</p>
      </div>
    );
  } else {
    board = (
      <ul className={`collage-board collage-prints${entries.length <= 4 ? ' collage-few' : ''}`}>
        {entries.map((entry) => (
          <li key={entry.entry_id}>
            <button type="button" className="collage-print" onClick={() => setOpen(entry)}>
              <img src={photoUrl(entry.photo, 'thumb')} alt="" loading="lazy" />
              <span>{entry.tradition.title}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <DashboardShell>
      <div className="collage">
        <ScreenBar back="/profile" title={`${user.first_name}'s Collage`}>
          {loaded && <span className="collage-count">{done} of {traditions.length}</span>}
        </ScreenBar>
        {board}
      </div>

      {open && (
        <Dialog label={open.tradition.title} onClose={() => setOpen(null)}>
          <img className="collage-photo" src={photoUrl(open.photo)} alt="Your photo" />
          <div className="collage-open">
            <h2>{open.tradition.title}</h2>
            <p className="collage-date">Logged {new Date(open.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</p>
            {open.note && <p className="collage-open-note">{open.note}</p>}
          </div>
        </Dialog>
      )}
    </DashboardShell>
  );
}

export default Collage;
