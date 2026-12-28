import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import ScreenBar from '../components/ScreenBar';
import { ChevronIcon, CloseIcon, IdeaIcon, MessageIcon, PlusIcon } from '../components/icons';
import useMounted from '../useMounted';
import './Inbox.css';

const OUTCOMES = { approved: 'Added', denied: 'Dismissed' };

const sender = (item) => `${item.user.first_name} ${item.user.last_name}`;
const shortDate = (date) => new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const longDate = (date) => new Date(date).toLocaleDateString(undefined, { dateStyle: 'medium' });

// A row holds the start of a message on one line, so that the link is not read out as the whole message.
function messageStart(message) {
  const line = message.replace(/\s+/g, ' ');
  return line.length > 60 ? `${line.slice(0, 60).trimEnd()}…` : line;
}

function Inbox() {
  // Both kinds in one list, newest first; null until both answer.
  const [items, setItems] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [view, setView] = useState('new');

  useEffect(() => {
    Promise.all([api.get('/traditions/suggestions'), api.get('/feedback')])
      .then(([suggestions, feedback]) => setItems([
        ...suggestions.data.suggestions.map((s) => ({
          key: `suggestion-${s.suggestion_id}`,
          to: `/admin/inbox/suggestions/${s.suggestion_id}`,
          icon: <IdeaIcon />,
          kind: 'Suggestion',
          text: s.title,
          isNew: s.status === 'pending',
          outcome: OUTCOMES[s.status],
          user: s.user,
          submitted_at: s.submitted_at,
        })),
        ...feedback.data.feedback.map((f) => ({
          key: `feedback-${f.feedback_id}`,
          to: `/admin/inbox/feedback/${f.feedback_id}`,
          icon: <MessageIcon />,
          kind: 'Feedback',
          text: messageStart(f.message),
          isNew: f.status === 'unread',
          user: f.user,
          submitted_at: f.submitted_at,
        })),
      ].sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))))
      .catch((err) => {
        console.error('Error fetching the inbox:', err);
        setLoadFailed(true);
      });
  }, []);

  const newCount = items?.filter((item) => item.isNew).length;
  const shown = items?.filter((item) => view === 'all' || item.isNew);
  const views = [
    ['new', 'New', newCount],
    ['all', 'All', items?.length],
  ];

  return (
    <DashboardShell>
      <div className="inbox">
        <header className="page-header inbox-header">
          <h1 className="page-title">Inbox</h1>
          {items && <p className="inbox-count">{newCount} new</p>}
        </header>

        <div className="switch inbox-views" role="radiogroup" aria-label="Show">
          {views.map(([value, label, count]) => (
            <label key={value}>
              <input type="radio" name="view" checked={view === value} onChange={() => setView(value)} />
              {label}{items && ` ${count}`}
            </label>
          ))}
        </div>

        {!items && !loadFailed && <p className="loading">Loading...</p>}
        {loadFailed && <p className="inbox-empty">Couldn&apos;t load the inbox.</p>}
        {shown?.length === 0 && <p className="inbox-empty">{view === 'new' ? 'Nothing new.' : 'Nothing here yet.'}</p>}

        <ul className="rows">
          {shown?.map((item) => (
            <li key={item.key}>
              <Link to={item.to} className={item.isNew ? 'row inbox-row inbox-new' : 'row inbox-row'}>
                {item.icon}
                <span className="inbox-text">
                  <span className="inbox-text-main">{item.text}</span>
                  <span className="inbox-line">
                    <span className="inbox-sender">{item.kind} from {sender(item)}</span>
                    <span className="inbox-when">{` · ${shortDate(item.submitted_at)}`}</span>
                  </span>
                </span>
                <span className="row-end">
                  {item.isNew ? <span className="inbox-dot"><span className="visually-hidden">New</span></span> : item.outcome}
                  <ChevronIcon />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </DashboardShell>
  );
}

// The item with this id from one of the two lists: undefined until it answers, then the item or null.
function useItem(path, list, idName, id, onFound) {
  const [item, setItem] = useState(undefined);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    // StrictMode runs this twice in development; only the run still current takes the answer.
    let current = true;
    api.get(path)
      .then((response) => {
        if (!current) return;
        const found = response.data[list].find((i) => String(i[idName]) === id) ?? null;
        setItem(found);
        if (found) onFound?.(found);
      })
      .catch((err) => {
        console.error('Error fetching the inbox:', err);
        if (current) setLoadFailed(true);
      });
    return () => {
      current = false;
    };
  }, [path, list, idName, id, onFound]);

  return { item, loadFailed };
}

function ItemState({ item, loadFailed }) {
  if (loadFailed) return <p className="inbox-empty">Couldn&apos;t load it.</p>;
  if (item === null) return <p className="inbox-empty">Not found.</p>;
  if (item === undefined) return <p className="loading">Loading...</p>;
  return null;
}

function SuggestionScreen({ suggestionId }) {
  const navigate = useNavigate();
  const { item: suggestion, loadFailed } = useItem('/traditions/suggestions', 'suggestions', 'suggestion_id', suggestionId);
  const [asking, setAsking] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [error, setError] = useState('');
  const dismissRow = useRef(null);
  const confirmDismiss = useRef(null);
  const mounted = useMounted();

  const dismiss = async () => {
    setDismissing(true);
    setError('');
    try {
      await api.patch(`/traditions/suggestions/${suggestion.suggestion_id}/review`, { action: 'deny' });
      if (mounted.current) navigate('/admin/inbox', { replace: true });
    } catch (err) {
      if (!mounted.current) return;
      // A 404 means it was added or dismissed elsewhere since this screen opened.
      flushSync(() => {
        setError(err.response?.status === 404
          ? 'Already handled.'
          : err.response?.data?.error || 'Could not dismiss it. Try again.');
        setDismissing(false);
      });
      confirmDismiss.current.focus();
    }
  };

  const keep = () => {
    flushSync(() => setAsking(false));
    dismissRow.current.focus();
  };

  let actions;
  if (suggestion?.status !== 'pending') {
    actions = suggestion && <p className="inbox-outcome">{OUTCOMES[suggestion.status]} {longDate(suggestion.reviewed_at)}</p>;
  } else if (asking) {
    actions = (
      <div className="ask">
        <p>Dismiss this suggestion?</p>
        <button type="button" ref={confirmDismiss} className="button button-danger" disabled={dismissing} onClick={dismiss}>
          {dismissing ? 'Dismissing...' : 'Dismiss'}
        </button>
        <button type="button" className="button button-quiet" autoFocus disabled={dismissing} onClick={keep}>
          Keep
        </button>
      </div>
    );
  } else {
    actions = (
      <ul className="rows">
        <li>
          <Link to="/admin/traditions/new" state={{ suggestion }} className="row">
            <PlusIcon />
            Turn into a tradition
            <span className="row-end"><ChevronIcon /></span>
          </Link>
        </li>
        <li>
          <button type="button" ref={dismissRow} className="row row-danger" onClick={() => setAsking(true)}>
            <CloseIcon />
            Dismiss
          </button>
        </li>
      </ul>
    );
  }

  return (
    <DashboardShell busy={dismissing}>
      <div className="inbox-item">
        <ScreenBar back="/admin/inbox" title="Suggestion" busy={dismissing} />
        <ItemState item={suggestion} loadFailed={loadFailed} />
        {suggestion && (
          <>
            <h2 className="inbox-item-title">{suggestion.title}</h2>
            <p className="inbox-from">From {sender(suggestion)} · {longDate(suggestion.submitted_at)}</p>
            <p className="inbox-body">{suggestion.description}</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            {actions}
          </>
        )}
      </div>
    </DashboardShell>
  );
}

function FeedbackScreen({ feedbackId }) {
  const navigate = useNavigate();
  // While the read-on-open request is out, Mark as unread waits, so the two cannot arrive in either order.
  const [reading, setReading] = useState(false);
  const markRead = useCallback((found) => {
    if (found.status !== 'unread') return;
    setReading(true);
    api.patch(`/feedback/${found.feedback_id}/status`, { status: 'read' })
      .catch((err) => console.error('Error marking the feedback read:', err))
      .finally(() => setReading(false));
  }, []);
  const { item: feedback, loadFailed } = useItem('/feedback', 'feedback', 'feedback_id', feedbackId, markRead);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const unreadRow = useRef(null);
  const mounted = useMounted();

  const markUnread = async () => {
    setSending(true);
    setError('');
    try {
      await api.patch(`/feedback/${feedback.feedback_id}/status`, { status: 'unread' });
      if (mounted.current) navigate('/admin/inbox', { replace: true });
    } catch (err) {
      if (!mounted.current) return;
      flushSync(() => {
        setError(err.response?.data?.error || 'Could not mark it unread. Try again.');
        setSending(false);
      });
      unreadRow.current.focus();
    }
  };

  return (
    <DashboardShell busy={sending}>
      <div className="inbox-item">
        <ScreenBar back="/admin/inbox" title="Feedback" busy={sending} />
        <ItemState item={feedback} loadFailed={loadFailed} />
        {feedback && (
          <>
            <p className="inbox-from">From {sender(feedback)} · {longDate(feedback.submitted_at)}</p>
            <p className="inbox-body">{feedback.message}</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <ul className="rows">
              <li>
                <button type="button" ref={unreadRow} className="row" disabled={sending || reading} onClick={markUnread}>
                  <MessageIcon />
                  {sending ? 'Marking...' : 'Mark as unread'}
                </button>
              </li>
            </ul>
          </>
        )}
      </div>
    </DashboardShell>
  );
}

// Keyed on the id, so another item's address starts afresh rather than showing the last one.
export function InboxSuggestion() {
  const { suggestionId } = useParams();
  return <SuggestionScreen key={suggestionId} suggestionId={suggestionId} />;
}

export function InboxFeedback() {
  const { feedbackId } = useParams();
  return <FeedbackScreen key={feedbackId} feedbackId={feedbackId} />;
}

export default Inbox;
