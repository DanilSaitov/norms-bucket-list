// idParam('traditionId') replaces req.params.traditionId with the number, or responds 400.
function idParam(name) {
  const label = name.replace(/Id$/, '');
  return (req, res, next) => {
    const id = Number(req.params[name]);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: `Invalid ${label} id` });
    }
    req.params[name] = id;
    next();
  };
}

module.exports = idParam;
