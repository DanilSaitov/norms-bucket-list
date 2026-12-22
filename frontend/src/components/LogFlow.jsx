import { useEffect, useState } from 'react';
import api from '../api';
import Dialog from './Dialog';
import PhotoPicker from './PhotoPicker';
import './LogFlow.css';

// From a chosen photo to a logged entry: the confirm step, then the moment after.
// done and total count the active traditions before this one is logged. onLogged runs on closing once the
// entry exists, with the new entry, or with nothing when another tab had already logged it; onClose otherwise.
function LogFlow({ tradition, photo: chosen, done, total, onLogged, onClose }) {
  const [photo, setPhoto] = useState(chosen);
  const [url, setUrl] = useState(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [entry, setEntry] = useState(null);
  const [taken, setTaken] = useState(false);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(photo);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);

  const send = async () => {
    setSending(true);
    setError('');
    const form = new FormData();
    form.append('tradition_id', tradition.tradition_id);
    form.append('photo', photo);
    form.append('note', note);

    try {
      setEntry((await api.post('/entries', form)).data.entry);
    } catch (err) {
      if (err.response?.status === 409) setTaken(true);
      else setError(err.response?.data?.error || 'Could not log it. Try again.');
    } finally {
      setSending(false);
    }
  };

  const choose = (file) => {
    setPhoto(file);
    setError('');
  };

  const close = () => (entry || taken ? onLogged(entry) : onClose());

  if (entry) {
    const count = done + 1;
    return (
      <Dialog key="moment" label={`Logged. Tradition ${count} of ${total}.`} onClose={close}>
        <div className="moment">
          <div className="moment-show" aria-hidden="true">
            <img className="moment-photo" src={url} alt="" />
            <span className="moment-tick">
              <svg viewBox="0 0 76 76">
                <circle cx="38" cy="38" r="33" pathLength="1" />
                <path d="m24 39 10 10 19-21" pathLength="1" />
              </svg>
              {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--turn': `${i * 30}deg` }} />)}
            </span>
            <p className="moment-logged">Logged.</p>
            <p className="moment-count">
              Tradition <span className="moment-roll"><b>{done}</b><b>{count}</b></span> of {total}
            </p>
            <span className="moment-dots">
              {Array.from({ length: total }, (_, i) => (
                <i key={i} className={i < done ? 'on' : i === done ? 'new' : undefined} />
              ))}
            </span>
          </div>
          <button type="button" className="moment-done" onClick={close}>Done</button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog label={`Log ${tradition.title}`} busy={sending} onClose={close}>
      <div className="log-flow">
        <h2 className="log-flow-title">{tradition.title}</h2>
        {url && <img className="log-flow-photo" src={url} alt="Your photo" />}

        {taken ? (
          <p className="form-error" role="alert">Already logged.</p>
        ) : (
          <>
            <label className="field">
              Note (optional)
              <textarea rows={3} maxLength={500} value={note} disabled={sending} onChange={(e) => setNote(e.target.value)} />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="log-flow-actions">
              <PhotoPicker className="button button-quiet" disabled={sending} onPick={choose}>Choose another</PhotoPicker>
              <button type="button" className="button" disabled={sending} onClick={send}>
                {sending ? 'Logging...' : 'Log it'}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

export default LogFlow;
