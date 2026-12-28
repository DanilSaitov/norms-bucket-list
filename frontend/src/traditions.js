// Stored tag names stay as the API has them; this is how people read them. The order is the filter's order.
export const TAG_LABELS = {
  oncampus: 'On campus',
  offcampus: 'Off campus',
  event: 'Events',
  social: 'Social',
  sports: 'Sports',
  academic: 'Academic',
  club: 'Clubs',
  engagement: 'Engagement',
  landmark: 'Landmarks',
  food: 'Food',
  datesensitive: 'Date sensitive',
  misc: 'Other',
};

export const tagNames = (tradition) => tradition.tags.map((t) => t.tag);

// The same reduction the server applies, so "On campus", "on-campus" and "oncampus" are one term.
const squash = (value) => value.toLowerCase().replace(/[\s_-]+/g, '');

// The server's rules (controllers/traditions.js): any selected tag, AND a term found in the title or
// description, or naming one of its tags. Here the term may also be the tag's label.
export function matches(tradition, term, selected = []) {
  const names = tagNames(tradition);
  if (selected.length > 0 && !selected.some((tag) => names.includes(tag))) return false;
  if (!term) return true;

  const lower = term.toLowerCase();
  const asTag = squash(term);
  return tradition.title.toLowerCase().includes(lower)
    || tradition.description.toLowerCase().includes(lower)
    || names.some((tag) => tag === asTag || squash(TAG_LABELS[tag]) === asTag);
}
