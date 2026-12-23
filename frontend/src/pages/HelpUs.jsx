import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import ScreenBar from '../components/ScreenBar';
import useMounted from '../useMounted';
import './HelpUs.css';

// Once sent, focus goes to "Sent.", so it is read out and focus is not left on the disabled button.
// Focusing a field instead would open the keyboard over it on a phone.
function useSend(path, empty) {
  const [fields, setFields] = useState(empty);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const sentLine = useRef(null);
  const mounted = useMounted();

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      await api.post(path, Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, value.trim()])));
      if (!mounted.current) return;
      flushSync(() => {
        setFields(empty);
        setSent(true);
        setSending(false);
      });
      sentLine.current.focus();
    } catch (err) {
      if (!mounted.current) return;
      setError(err.response?.data?.error || 'Could not send it. Try again.');
      setSending(false);
    }
  };

  const field = (name) => ({
    value: fields[name],
    disabled: sending,
    required: true,
    onChange: (e) => {
      setFields({ ...fields, [name]: e.target.value });
      setSent(false);
    },
  });

  return { field, submit, sending, error, sent, sentLine };
}

function SuggestTradition() {
  const { field, submit, sending, error, sent, sentLine } = useSend('/traditions/suggestions', { title: '', description: '' });

  return (
    <DashboardShell busy={sending}>
      <form className="screen-form" onSubmit={submit}>
        <ScreenBar back="/profile" title="Suggest a tradition" busy={sending} />
        <p className="help-lead">Want to see a tradition be added? Tell us more below!</p>
        <label className="field">
          Name
          <input maxLength={255} {...field('title')} />
        </label>
        <label className="field">
          What is it?
          <textarea rows={5} maxLength={1000} {...field('description')} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {sent && <p className="form-done" role="status" tabIndex={-1} ref={sentLine}>Sent.</p>}
        <button type="submit" className="button" disabled={sending}>{sending ? 'Sending...' : 'Send'}</button>
      </form>
    </DashboardShell>
  );
}

export function Feedback() {
  const { field, submit, sending, error, sent, sentLine } = useSend('/feedback', { subject: '', message: '' });

  return (
    <DashboardShell busy={sending}>
      <form className="screen-form" onSubmit={submit}>
        <ScreenBar back="/profile" title="Send feedback" busy={sending} />
        <p className="help-lead">Something broken, missing or confusing? Tell us.</p>
        <label className="field">
          Subject
          <input maxLength={100} {...field('subject')} />
        </label>
        <label className="field">
          Message
          <textarea rows={5} maxLength={1000} {...field('message')} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {sent && <p className="form-done" role="status" tabIndex={-1} ref={sentLine}>Sent.</p>}
        <button type="submit" className="button" disabled={sending}>{sending ? 'Sending...' : 'Send'}</button>
      </form>
    </DashboardShell>
  );
}

export default SuggestTradition;
