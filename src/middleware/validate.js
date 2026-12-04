// Postgres rejects NUL in text columns, so it never gets past the edge.
function hasNul(value) {
  if (typeof value === 'string') return value.includes('\0');
  return value !== null && typeof value === 'object' && Object.values(value).some(hasNul);
}

function validate(schema) {
  return (req, res, next) => {
    if (hasNul(req.body)) {
      return res.status(400).json({ error: 'Invalid characters' });
    }
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      return res.status(400).json({ error: result.error.issues[0].message });
    }
    req.body = result.data;
    next();
  };
}

module.exports = validate;
