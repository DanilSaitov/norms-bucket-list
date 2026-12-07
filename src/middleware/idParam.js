// Ids are Postgres INT4 columns.
const MAX_ID = 2147483647;

// idParam('traditionId') replaces req.params.traditionId with the number, or responds 400.
function idParam(name) {
  const label = name.replace(/Id$/, '');
  return (req, res, next) => {
    const id = Number(req.params[name]);
    if (!Number.isInteger(id) || id <= 0 || id > MAX_ID) {
      return res.status(400).json({ error: `Invalid ${label} id` });
    }
    req.params[name] = id;
    next();
  };
}

idParam.MAX_ID = MAX_ID;

module.exports = idParam;
