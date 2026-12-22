import { useEffect, useRef } from 'react';
import { CloseIcon } from './icons';
import './Dialog.css';

// Mount it to open it. onClose runs however it closes, by its button or by Escape; the parent then unmounts it.
// While busy it refuses both. Chrome closes on a second Escape even when cancel is refused, so closedby
// does it there; refusing cancel covers browsers that do not know closedby.
function Dialog({ label, busy, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    ref.current.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={label}
      closedby={busy ? 'none' : 'closerequest'}
      onCancel={(e) => busy && e.preventDefault()}
      onClose={onClose}
    >
      <button type="button" className="dialog-close" aria-label="Close" disabled={busy} onClick={() => ref.current.close()}>
        <CloseIcon />
      </button>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

export default Dialog;
