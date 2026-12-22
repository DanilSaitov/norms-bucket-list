// A label around a hidden file input: it opens the phone's camera-or-library chooser (no capture
// attribute, so an older photo can be used) and the input keeps it reachable by keyboard.
function PhotoPicker({ ref, className, label, disabled, onPick, children }) {
  const pick = (e) => {
    const file = e.target.files[0];
    // Cleared so that choosing the same file again, after a failure, still counts as a choice.
    e.target.value = '';
    if (file) onPick(file);
  };

  return (
    <label className={className}>
      <input ref={ref} type="file" accept="image/*" className="visually-hidden" aria-label={label} disabled={disabled} onChange={pick} />
      {children}
    </label>
  );
}

export default PhotoPicker;
