// Turns errors into JSON responses. Postgres constraint errors become client errors.
const PG_ERRORS = {
  '23505': [409, 'Already exists'],                 // unique violation (e.g. second host, double vote)
  '23503': [400, 'Referenced record does not exist'], // foreign key violation
  '23502': [400, 'Missing required field'],         // not null violation
  '23514': [400, 'Invalid value'],                  // check violation
  '22P02': [400, 'Invalid value'],                  // invalid input (e.g. unknown phase)
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (PG_ERRORS[err.code]) {
    const [status, message] = PG_ERRORS[err.code];
    return res.status(status).json({ error: message, detail: err.detail || err.message });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}

module.exports = { HttpError, notFoundHandler, errorHandler };
