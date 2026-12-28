import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import PhotoPicker from '../components/PhotoPicker';
import ScreenBar from '../components/ScreenBar';
import { ArchiveIcon, RestoreIcon } from '../components/icons';
import { TAG_LABELS, tagNames } from '../traditions';
import useMounted from '../useMounted';
import './EditTradition.css';

const blank = { title: '', description: '', image: null, tags: [], seasonal: false };

// Tags sorted, so that the same set compares equal however it was ticked.
const fieldsOf = (tradition) => ({
  title: tradition.title,
  description: tradition.description,
  tags: tagNames(tradition).sort(),
  seasonal: tradition.seasonal,
});

// A suggestion, if given, fills in a new tradition; saving approves it and returns to the inbox.
function TraditionScreen({ traditionId, suggestion }) {
  const isNew = traditionId === undefined;
  const navigate = useNavigate();
  const done = suggestion ? '/admin/inbox' : '/admin';
  // The tradition as the server has it: undefined until it answers, null if there is no such one.
  const [tradition, setTradition] = useState(isNew ? blank : undefined);
  const [fields, setFields] = useState(
    isNew ? fieldsOf(suggestion ? { ...blank, title: suggestion.title, description: suggestion.description } : blank) : null,
  );
  const [tagList, setTagList] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // The chosen file and its preview URL, which is revoked when another is chosen or the screen goes.
  const [banner, setBanner] = useState(null);
  const [retiring, setRetiring] = useState(false);
  // 'save' or 'active' while that request is out.
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState('');
  const busy = saving !== null;
  // The chosen file once it is uploaded, with its path, so that a retried save does not upload it again.
  const uploaded = useRef(null);
  const activeRow = useRef(null);
  const confirmRetire = useRef(null);
  const seasonalHint = useId();
  const mounted = useMounted();

  useEffect(() => {
    const failed = (err) => {
      console.error('Error loading the tradition:', err);
      setLoadFailed(true);
    };
    // In the order people see tags elsewhere, rather than the server's.
    api.get('/traditions/tags')
      .then((response) => setTagList(Object.keys(TAG_LABELS).filter((tag) => response.data.tags.includes(tag))))
      .catch(failed);
    if (isNew) return;
    // There is no request for one tradition; the admin's list has them all.
    api.get('/traditions/all')
      .then((response) => {
        const found = response.data.find((t) => String(t.tradition_id) === traditionId) ?? null;
        setTradition(found);
        if (found) setFields(fieldsOf(found));
      })
      .catch(failed);
  }, [isNew, traditionId]);

  useEffect(() => () => banner && URL.revokeObjectURL(banner.url), [banner]);

  const set = (name, value) => setFields({ ...fields, [name]: value });

  const toggleTag = (tag) => set('tags', fields.tags.includes(tag) ? fields.tags.filter((t) => t !== tag) : [...fields.tags, tag].sort());

  // control, if given, is the button that sent the request; it was disabled meanwhile and gets focus back.
  // From a suggestion, a 404 means it was added or dismissed elsewhere since this screen opened.
  const fail = (err, control) => {
    if (!mounted.current) return;
    flushSync(() => {
      setError(suggestion && err.response?.status === 404
        ? 'Already handled.'
        : err.response?.data?.error || 'Could not save it. Try again.');
      setSaving(null);
    });
    control?.current.focus();
  };

  const save = async (e) => {
    e.preventDefault();
    if (!banner && !tradition.image) {
      setError('Choose a banner.');
      return;
    }
    if (fields.tags.length === 0) {
      setError('Choose at least one tag.');
      return;
    }

    const values = { ...fields, title: fields.title.trim(), description: fields.description.trim() };
    const saved = fieldsOf(tradition);
    const changes = isNew ? values : Object.fromEntries(
      Object.entries(values).filter(([name, value]) => String(value) !== String(saved[name])),
    );
    if (!banner && Object.keys(changes).length === 0) {
      navigate('/admin', { replace: true });
      return;
    }

    setSaving('save');
    setError('');
    try {
      if (banner && uploaded.current?.file !== banner.file) {
        const form = new FormData();
        form.append('image', banner.file);
        uploaded.current = { file: banner.file, image: (await api.post('/traditions/upload-image', form)).data.image };
      }
      if (banner) changes.image = uploaded.current.image;
      if (isNew) await api.post('/traditions', suggestion ? { ...changes, suggestion_id: suggestion.suggestion_id } : changes);
      else await api.patch(`/traditions/${traditionId}`, changes);
      if (mounted.current) navigate(done, { replace: true });
    } catch (err) {
      fail(err);
    }
  };

  // Only the switch is sent; anything typed stays in the form, unsaved.
  const setActive = async (isActive, control) => {
    setSaving('active');
    setError('');
    try {
      const { data } = await api.patch(`/traditions/${traditionId}`, { is_active: isActive });
      if (!mounted.current) return;
      flushSync(() => {
        setTradition(data.tradition);
        setRetiring(false);
        setSaving(null);
      });
      activeRow.current.focus();
    } catch (err) {
      fail(err, control);
    }
  };

  const keep = () => {
    flushSync(() => setRetiring(false));
    activeRow.current.focus();
  };

  let activeControl = null;
  if (tradition && !isNew) {
    if (retiring) {
      activeControl = (
        <div className="tradition-ask">
          <p>Students stop seeing it. Their photos stay.</p>
          <button type="button" ref={confirmRetire} className="button tradition-retire" disabled={busy} onClick={() => setActive(false, confirmRetire)}>
            {saving === 'active' ? 'Retiring...' : 'Retire'}
          </button>
          <button type="button" className="button button-quiet" autoFocus disabled={busy} onClick={keep}>
            Keep
          </button>
        </div>
      );
    } else if (tradition.is_active) {
      activeControl = (
        <button type="button" ref={activeRow} className="row row-danger" disabled={busy} onClick={() => setRetiring(true)}>
          <ArchiveIcon />
          Retire
        </button>
      );
    } else {
      activeControl = (
        <button type="button" ref={activeRow} className="row" disabled={busy} onClick={() => setActive(true, activeRow)}>
          <RestoreIcon />
          {saving === 'active' ? 'Restoring...' : 'Restore'}
        </button>
      );
    }
  }

  const ready = fields && tagList;
  const image = banner?.url ?? tradition?.image;

  return (
    <DashboardShell busy={busy}>
      <form className="screen-form" onSubmit={save}>
        <ScreenBar back={suggestion ? `/admin/inbox/suggestions/${suggestion.suggestion_id}` : '/admin'} title={isNew ? 'New tradition' : 'Edit tradition'} busy={busy}>
          {tradition?.is_active === false && <span className="tradition-state">Retired</span>}
        </ScreenBar>

        {loadFailed && <p className="tradition-empty">Couldn&apos;t load this page.</p>}
        {!loadFailed && tradition === null && <p className="tradition-empty">Not found.</p>}
        {!loadFailed && tradition !== null && !ready && <p className="loading">Loading...</p>}

        {ready && !loadFailed && (
          <>
            <div className="tradition-banner">
              {image && <img src={image} alt="Banner" />}
            </div>
            <PhotoPicker className="button button-quiet" disabled={busy} onPick={(file) => setBanner({ file, url: URL.createObjectURL(file) })}>
              {image ? 'Change banner' : 'Choose banner'}
            </PhotoPicker>

            <label className="field">
              Name
              <input value={fields.title} maxLength={120} required disabled={busy} onChange={(e) => set('title', e.target.value)} />
            </label>
            <label className="field">
              Description
              <textarea rows={5} maxLength={2000} required value={fields.description} disabled={busy} onChange={(e) => set('description', e.target.value)} />
            </label>

            <fieldset className="tradition-tags">
              <legend>Tags</legend>
              {tagList.map((tag) => (
                <label key={tag} className="tradition-check">
                  <input type="checkbox" checked={fields.tags.includes(tag)} disabled={busy} onChange={() => toggleTag(tag)} />
                  {TAG_LABELS[tag]}
                </label>
              ))}
            </fieldset>

            <div>
              <label className="tradition-check">
                <input type="checkbox" checked={fields.seasonal} disabled={busy} aria-describedby={seasonalHint} onChange={(e) => set('seasonal', e.target.checked)} />
                Seasonal
              </label>
              <p className="tradition-hint" id={seasonalHint}>Only happens at certain times of year.</p>
            </div>

            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button" disabled={busy}>{saving === 'save' ? 'Saving...' : 'Save'}</button>
            {activeControl}
          </>
        )}
      </form>
    </DashboardShell>
  );
}

// Keyed on the address, so moving from one tradition to another starts afresh. A suggestion's screen
// sends its suggestion along in the history entry's state.
function EditTradition() {
  const { traditionId } = useParams();
  const { state } = useLocation();
  return <TraditionScreen key={traditionId ?? 'new'} traditionId={traditionId} suggestion={state?.suggestion} />;
}

export default EditTradition;
