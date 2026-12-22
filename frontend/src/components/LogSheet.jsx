import { useEffect, useState } from 'react';
import api from '../api';
import { matches } from '../traditions';
import Dialog from './Dialog';
import LogFlow from './LogFlow';
import PhotoPicker from './PhotoPicker';
import { CameraIcon } from './icons';
import './LogSheet.css';

// Each row is the photo picker for its tradition. The flow is a sibling of the sheet, not inside it, so
// that its close event does not reach the sheet's dialog too.
function LogSheet({ onClose, onLogged }) {
  const [list, setList] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [picked, setPicked] = useState(null);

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

  const term = searchTerm.trim();
  const shown = list?.left.filter((tradition) => matches(tradition, term));

  return (
    <>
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
                <PhotoPicker
                  className="log-sheet-row"
                  label={`Add photo for ${tradition.title}`}
                  onPick={(photo) => setPicked({ tradition, photo })}
                >
                  <img src={tradition.image} alt="" loading="lazy" />
                  <span>{tradition.title}</span>
                  <CameraIcon />
                </PhotoPicker>
              </li>
            ))}
          </ul>
        </div>
      </Dialog>

      {picked && (
        <LogFlow
          tradition={picked.tradition}
          photo={picked.photo}
          done={list.total - list.left.length}
          total={list.total}
          onLogged={onLogged}
          onClose={() => setPicked(null)}
        />
      )}
    </>
  );
}

export default LogSheet;
