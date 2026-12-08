import { useEffect, useRef } from 'react';
import { CloseIcon } from './icons';
import './Dialog.css';

// Mount it to open it. onClose runs however it closes, by its button or by Escape; the parent then unmounts it.
function Dialog({ label, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    ref.current.showModal();
  }, []);

  return (
    <dialog ref={ref} className="dialog" aria-label={label} onClose={onClose}>
      <button type="button" className="dialog-close" aria-label="Close" onClick={() => ref.current.close()}>
        <CloseIcon />
      </button>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

export default Dialog;
