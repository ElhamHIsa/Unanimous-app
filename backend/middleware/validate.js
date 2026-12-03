// Small request-body checks. Throw HttpError(400) so the error handler responds.
const { HttpError } = require('./errors');

// Every listed field must be present (not undefined/null/empty string)
function requireFields(body, fields) {
  const missing = fields.filter(f => body?.[f] === undefined || body[f] === null || body[f] === '');
  if (missing.length) throw new HttpError(400, `Missing required field(s): ${missing.join(', ')}`);
}

// Listed fields, when present, must be real booleans (Postgres would otherwise accept "yes", "1", ...)
function requireBooleans(body, fields) {
  const wrong = fields.filter(f => body?.[f] !== undefined && typeof body[f] !== 'boolean');
  if (wrong.length) throw new HttpError(400, `Field(s) must be true or false: ${wrong.join(', ')}`);
}

// Throws 404 when a lookup returned nothing; otherwise returns the record
function found(record, what) {
  if (!record) throw new HttpError(404, `${what} not found`);
  return record;
}

module.exports = { requireFields, requireBooleans, found };
