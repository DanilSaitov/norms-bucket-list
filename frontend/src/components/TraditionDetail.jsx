import { useState } from 'react';
import api, { photoUrl } from '../api';
import { TAG_LABELS, tagNames } from '../traditions';
import PhotoPicker from './PhotoPicker';
import { CameraIcon, CheckIcon } from './icons';
import './TraditionDetail.css';

export function Entry({ entry, onChange, onRemove }) {
  // 'photo', 'note' or 'remove' while that request is out.
  const [saving, setSaving] = useState(null);
  const [draft, setDraft] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const busy = saving !== null;

  const save = async (field, value) => {
    setSaving(field);
    setError('');
    const form = new FormData();
    form.append(field, value);

    try {
      onChange((await api.patch(`/entries/${entry.entry_id}`, form)).data.entry);
      setDraft(null);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save it. Try again.');
    } finally {
      setSaving(null);
    }
  };

  const remove = async () => {
    setSaving('remove');
    setError('');
    try {
      await api.delete(`/entries/${entry.entry_id}`);
      onRemove(entry);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not remove it. Try again.');
      setSaving(null);
    }
  };

  let actions;
  if (draft !== null) {
    actions = (
      <>
        <button type="button" className="button" disabled={busy} onClick={() => save('note', draft)}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button type="button" className="button button-quiet" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
      </>
    );
  } else if (removing) {
    actions = (
      <>
        <p className="detail-ask">Remove this entry? The photo is deleted.</p>
        <button type="button" className="button detail-remove" disabled={busy} onClick={remove}>
          {saving ? 'Removing...' : 'Remove'}
        </button>
        <button type="button" className="button button-quiet" autoFocus disabled={busy} onClick={() => setRemoving(false)}>
          Keep
        </button>
      </>
    );
  } else {
    actions = (
      <>
        <PhotoPicker className="button button-quiet" disabled={busy} onPick={(photo) => save('photo', photo)}>
          {saving === 'photo' ? 'Saving...' : 'Replace photo'}
        </PhotoPicker>
        <button type="button" className="button button-quiet" disabled={busy} onClick={() => setDraft(entry.note ?? '')}>
          {entry.note ? 'Edit note' : 'Add a note'}
        </button>
        <button type="button" className="button button-quiet detail-remove" disabled={busy} onClick={() => setRemoving(true)}>
          Remove
        </button>
      </>
    );
  }

  return (
    <section className="detail-entry">
      <p className="detail-entry-head">
        <span className="done-mark">
          <CheckIcon />
          Done
        </span>
        {new Date(entry.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
      </p>
      <img className="detail-photo" src={photoUrl(entry.photo)} alt="Your photo" />
      {draft !== null ? (
        <label className="field">
          Note
          <textarea autoFocus rows={4} maxLength={500} value={draft} disabled={busy} onChange={(e) => setDraft(e.target.value)} />
        </label>
      ) : (
        entry.note && <p className="detail-note">{entry.note}</p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="detail-actions">{actions}</div>
    </section>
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
          <Entry entry={entry} onChange={onChange} onRemove={onRemove} />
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
