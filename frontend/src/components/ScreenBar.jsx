import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BackIcon } from './icons';
import './ScreenBar.css';

// The title takes focus on arrival, so keyboard and screen reader users start at it after any navigation.
// Back replaces this screen in history, so the browser's back button does not open it again.
function ScreenBar({ back, title, busy, children }) {
  const heading = useRef(null);

  useEffect(() => {
    heading.current.focus();
  }, []);

  return (
    <header className="screen-bar">
      <Link
        to={back}
        replace
        className="screen-back"
        aria-label="Back"
        aria-disabled={busy || undefined}
        onClick={(e) => busy && e.preventDefault()}
      >
        <BackIcon />
      </Link>
      <h1 className="screen-title" ref={heading} tabIndex={-1}>{title}</h1>
      {children}
    </header>
  );
}

export default ScreenBar;
