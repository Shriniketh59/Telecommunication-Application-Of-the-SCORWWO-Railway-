/**
 * Zod validation. Parsed values are put on req.validated.{body,query,params}
 * (Express 5 makes req.query read-only, so we never overwrite it).
 */
function validate({ body, query, params }) {
  return (req, _res, next) => {
    req.validated = req.validated || {};
    if (params) req.validated.params = params.parse(req.params);
    if (query) req.validated.query = query.parse(req.query);
    if (body) req.validated.body = body.parse(req.body ?? {});
    next();
  };
}

module.exports = validate;
