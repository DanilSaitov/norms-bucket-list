import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { matches } from '../traditions';
import Dialog from './Dialog';
import { CameraIcon } from './icons';
import './LogSheet.css';

// Choosing a tradition opens its detail on Home, which holds the photo form.
function LogSheet({ onClose }) {
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    Promise.all([api.get('/traditions'), api.get('/entries')])
      .then(([traditions, entries]) => {
        const done = entries.data.entries.map((e) => e.tradition_id);
        setList({
          total: traditions.data.length,
          left: traditions.data.filter((t) => !done.includes(t.tradition_id)),
        });
      })
      .catch((err) => {
        console.error('Error fetching traditions:', err);
        setLoadFailed(true);
      });
  }, []);

  const choose = (tradition) => {
    onClose();
    navigate('/home', { state: { log: tradition.tradition_id } });
  };

  const term = searchTerm.trim();
  const shown = list?.left.filter((tradition) => matches(tradition, term));

  return (
    <Dialog label="Log a tradition" onClose={onClose}>
      <div className="log-sheet">
        <h2 className="log-sheet-title">Log a tradition</h2>
        <p className="log-sheet-lead">Which one did you do?</p>
        <input
          type="search"
          className="log-sheet-search"
          aria-label="Search traditions"
          placeholder="Search traditions"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        {loadFailed && <p className="log-sheet-empty">Couldn&apos;t load the traditions.</p>}
        {list?.left.length === 0 && <p className="log-sheet-empty">Nothing left. All {list.total} done.</p>}
        {list?.left.length > 0 && shown.length === 0 && (
          <p className="log-sheet-empty">&quot;{term}&quot; not found.</p>
        )}

        <ul className="log-sheet-list">
          {shown?.map((tradition) => (
            <li key={tradition.tradition_id}>
              <button type="button" className="log-sheet-row" onClick={() => choose(tradition)}>
                <img src={tradition.image} alt="" loading="lazy" />
                <span>{tradition.title}</span>
                <CameraIcon />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}

export default LogSheet;
