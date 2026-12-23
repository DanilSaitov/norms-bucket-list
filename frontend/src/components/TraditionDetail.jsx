import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import api, { photoUrl } from '../api';
import { TAG_LABELS, tagNames } from '../traditions';
import useMounted from '../useMounted';
import PhotoPicker from './PhotoPicker';
import { CameraIcon, CheckIcon, ChevronIcon, PenIcon, TrashIcon } from './icons';
import './TraditionDetail.css';

// The note and what can be done to an entry. The caller shows the photo, and hears of a change or a
// removal even if this has gone meanwhile. onBusy, if given, hears whether a request is out.
export function EntryActions({ entry, onChange, onRemove, onBusy }) {
  // 'photo', 'note' or 'remove' while that request is out.
  const [saving, setSaving] = useState(null);
  const [draft, setDraft] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const busy = saving !== null;
  const removeRow = useRef(null);
  const mounted = useMounted();

  useEffect(() => {
    onBusy?.(busy);
  }, [busy, onBusy]);

  const save = async (field, value) => {
    setSaving(field);
    setError('');
    const form = new FormData();
    form.append(field, value);

    try {
      onChange((await api.patch(`/entries/${entry.entry_id}`, form)).data.entry);
      if (!mounted.current) return;
      setDraft(null);
    } catch (err) {
      if (!mounted.current) return;
      setError(err.response?.data?.error || 'Could not save it. Try again.');
    }
    setSaving(null);
  };

  const remove = async () => {
    setSaving('remove');
    setError('');
    try {
      await api.delete(`/entries/${entry.entry_id}`);
      onRemove(entry);
    } catch (err) {
      if (!mounted.current) return;
      setError(err.response?.data?.error || 'Could not remove it. Try again.');
      setSaving(null);
    }
  };

  const keep = () => {
    flushSync(() => setRemoving(false));
    removeRow.current.focus();
  };

  let actions;
  if (draft !== null) {
    actions = (
      <div className="detail-actions">
        <button type="button" className="button" disabled={busy} onClick={() => save('note', draft)}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button type="button" className="button button-quiet" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
      </div>
    );
  } else if (removing) {
    actions = (
      <div className="detail-actions">
        <p className="detail-ask">Remove this entry? The photo is deleted.</p>
        <button type="button" className="button detail-remove" disabled={busy} onClick={remove}>
          {saving ? 'Removing...' : 'Remove'}
        </button>
        <button type="button" className="button button-quiet" autoFocus disabled={busy} onClick={keep}>
          Keep
        </button>
      </div>
    );
  } else {
    actions = (
      <ul className="rows">
        <li>
          <PhotoPicker className="row" disabled={busy} onPick={(photo) => save('photo', photo)}>
            <CameraIcon />
            {saving === 'photo' ? 'Saving...' : 'Replace photo'}
            <span className="row-end"><ChevronIcon /></span>
          </PhotoPicker>
        </li>
        <li>
          <button type="button" className="row" disabled={busy} onClick={() => setDraft(entry.note ?? '')}>
            <PenIcon />
            {entry.note ? 'Edit note' : 'Add a note'}
            <span className="row-end"><ChevronIcon /></span>
          </button>
        </li>
        <li>
          <button type="button" ref={removeRow} className="row row-danger" disabled={busy} onClick={() => setRemoving(true)}>
            <TrashIcon />
            Remove
          </button>
        </li>
      </ul>
    );
  }

  return (
    <>
      {draft !== null ? (
        <label className="field">
          Note
          <textarea autoFocus rows={4} maxLength={500} value={draft} disabled={busy} onChange={(e) => setDraft(e.target.value)} />
        </label>
      ) : (
        entry.note && <p className="detail-note">{entry.note}</p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {actions}
    </>
  );
}

function TraditionDetail({ tradition, entry, onPhoto, onChange, onRemove }) {
  return (
    <>
      <img className="detail-banner" src={tradition.image} alt="" />
      <div className="detail">
        <h2 className="detail-title">{tradition.title}</h2>
        <p className="detail-tags">{tagNames(tradition).map((tag) => TAG_LABELS[tag]).join(' · ')}</p>
        <p className="detail-description">{tradition.description}</p>

        {entry ? (
          <section className="detail-entry">
            <p className="detail-entry-head">
              <span className="done-mark">
                <CheckIcon />
                Done
              </span>
              {new Date(entry.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </p>
            <img className="detail-photo" src={photoUrl(entry.photo)} alt="Your photo" />
            <EntryActions entry={entry} onChange={onChange} onRemove={onRemove} />
          </section>
        ) : (
          <PhotoPicker className="button detail-add" label={`Add photo for ${tradition.title}`} onPick={onPhoto}>
            <CameraIcon />
            Add photo
          </PhotoPicker>
        )}
      </div>
    </>
  );
}

export default TraditionDetail;
