import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import { ChevronIcon, PlusIcon, SearchIcon } from '../components/icons';
import { TAG_LABELS, matches, tagNames } from '../traditions';
import './AdminTraditions.css';

function AdminTraditions() {
  const [traditions, setTraditions] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    api.get('/traditions/all')
      .then((response) => setTraditions(response.data))
      .catch((err) => {
        console.error('Error fetching traditions:', err);
        setLoadFailed(true);
      });
  }, []);

  // Listed first, then retired; the sort keeps the server's order within each.
  const ordered = traditions && [...traditions].sort((a, b) => b.is_active - a.is_active);
  const shown = ordered?.filter((tradition) => matches(tradition, searchTerm.trim()));
  const retired = traditions?.filter((t) => !t.is_active).length;

  return (
    <DashboardShell>
      <div className="admin-traditions">
        <header className="page-header admin-traditions-header">
          <div>
            <h1 className="admin-traditions-title">Traditions</h1>
            {traditions && <p className="admin-traditions-count">{traditions.length - retired} listed, {retired} retired</p>}
          </div>
          <div className="header-search admin-traditions-search">
            <SearchIcon />
            <input
              type="search"
              aria-label="Search traditions"
              placeholder="Search traditions"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </header>

        <ul className="rows">
          <li>
            <Link to="/admin/traditions/new" className="row">
              <PlusIcon />
              Add a tradition
              <span className="row-end"><ChevronIcon /></span>
            </Link>
          </li>
          {shown?.map((tradition) => (
            <li key={tradition.tradition_id}>
              <Link
                to={`/admin/traditions/${tradition.tradition_id}`}
                className={tradition.is_active ? 'row admin-tradition' : 'row admin-tradition admin-tradition-retired'}
              >
                <img src={tradition.image} alt="" loading="lazy" />
                <span className="admin-tradition-text">
                  <span className="admin-tradition-title">{tradition.title}</span>
                  <span className="admin-tradition-line">
                    {[
                      ...tagNames(tradition).map((tag) => TAG_LABELS[tag]),
                      tradition.seasonal && 'Seasonal',
                      !tradition.is_active && 'Retired',
                    ].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="row-end"><ChevronIcon /></span>
              </Link>
            </li>
          ))}
        </ul>

        {!traditions && !loadFailed && <p className="loading">Loading...</p>}
        {loadFailed && <p className="admin-traditions-empty">Couldn&apos;t load the traditions.</p>}
        {traditions?.length === 0 && <p className="admin-traditions-empty">No traditions yet.</p>}
        {traditions?.length > 0 && shown.length === 0 && <p className="admin-traditions-empty">No traditions match.</p>}
      </div>
    </DashboardShell>
  );
}

export default AdminTraditions;
