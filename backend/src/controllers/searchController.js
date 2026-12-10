const searchClient = require('../services/searchClient');

async function search(req, res) {
  const { q, page, pageSize } = req.validated.query;
  const result = await searchClient.search({ q, page, pageSize });
  res.set('Cache-Control', 'no-store');
  res.json(result);
}

async function suggest(req, res) {
  const { q } = req.validated.query;
  const result = await searchClient.suggest({ q });
  res.set('Cache-Control', 'no-store');
  res.json(result);
}

module.exports = { search, suggest };
