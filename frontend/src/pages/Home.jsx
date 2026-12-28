import { useCallback, useEffect, useRef, useState } from 'react';
import api, { photoUrl } from '../api';
import DashboardShell from '../components/DashboardShell';
import Dialog from '../components/Dialog';
import LogFlow from '../components/LogFlow';
import TraditionDetail from '../components/TraditionDetail';
import { CheckIcon, SearchIcon, SlidersIcon } from '../components/icons';
import { TAG_LABELS, matches, tagNames } from '../traditions';
import './Home.css';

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
  const [photo, setPhoto] = useState(null);

  useEffect(() => {
    api.get('/traditions')
      .then((response) => setTraditions(response.data))
      .catch((err) => {
        console.error('Error fetching traditions:', err);
        setLoadFailed(true);
      });
  }, []);

  // Counts the logs, changes and removals made here. A list asked for before one of them is older than
  // the one shown, so it is not used and the list is asked for again.
  const changes = useRef(0);
  const changeEntries = (update) => {
    changes.current += 1;
    setEntries(update);
  };

  const loadEntries = useCallback(function load() {
    const asked = changes.current;
    api.get('/entries')
      .then((response) => {
        if (asked === changes.current) setEntries(response.data.entries);
        else load();
      })
      .catch((err) => {
        console.error('Error fetching entries:', err);
        setLoadFailed(true);
      });
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const entryFor = (tradition) => entries?.find((e) => e.tradition_id === tradition.tradition_id);

  const toggleTag = (tag) => {
    setSearchTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSearchTags([]);
  };

  // Without the entry, another tab logged it first, so the list is read again.
  const logged = (entry) => {
    setPicked(null);
    setPhoto(null);
    if (entry) changeEntries((prev) => [entry, ...(prev ?? [])]);
    else loadEntries();
  };

  const replaceEntry = (entry) => changeEntries((prev) => prev.map((e) => (e.entry_id === entry.entry_id ? entry : e)));
  const removeEntry = (entry) => changeEntries((prev) => prev.filter((e) => e.entry_id !== entry.entry_id));

  // Either list failing fails the page: without the entries every tile would say not done.
  const listed = loadFailed ? null : traditions;
  const term = searchTerm.trim();
  const inView = (tradition) => view === 'all' || (view === 'done') === Boolean(entryFor(tradition));
  const shown = listed?.filter((tradition) => inView(tradition) && matches(tradition, term, searchTags));
  const listedTags = Object.keys(TAG_LABELS).filter((tag) => listed?.some((t) => tagNames(t).includes(tag)));
  const active = listed?.find((t) => t.tradition_id === picked);

  // The list holds active traditions only, so an entry for a retired one is not counted.
  const counted = listed?.length > 0 && entries;
  const total = listed?.length;
  const done = counted && listed.filter(entryFor).length;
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
    <DashboardShell onLogged={logged}>
      <header className="page-header home-header">
        <div className="home-heading">
          <div>
            <h1 className="page-title">Traditions</h1>
            {counted && <p className="home-left">{done === total ? 'All done.' : `${total - done} to go`}</p>}
          </div>
          {counted && <Ring done={done} total={total} />}
        </div>

        <div className="header-search home-search">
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

      <div className="switch home-views" role="radiogroup" aria-label="Show">
        {views.map(([value, label, count]) => (
          <label key={value}>
            <input type="radio" name="view" checked={view === value} onChange={() => setView(value)} />
            {label}{counted && ` ${count}`}
          </label>
        ))}
      </div>

      {loadFailed && <p className="home-empty">Couldn&apos;t load the traditions.</p>}
      {listed?.length === 0 && <p className="home-empty">No traditions available yet.</p>}
      {listed?.length > 0 && shown.length === 0 && (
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
        <Dialog label={active.title} onClose={() => setPicked(null)}>
          <TraditionDetail
            tradition={active}
            entry={entryFor(active)}
            onPhoto={setPhoto}
            onChange={replaceEntry}
            onRemove={removeEntry}
          />
        </Dialog>
      )}

      {/* Beside the detail rather than inside it, so that closing the flow does not close the detail too. */}
      {photo && (
        <LogFlow
          tradition={active}
          photo={photo}
          done={done}
          total={total}
          onLogged={logged}
          onClose={() => setPhoto(null)}
        />
      )}
    </DashboardShell>
  );
}

export default Home;
