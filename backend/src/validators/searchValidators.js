const { z } = require('zod');

// Light gateway-side validation; the Python service does full normalization.
const searchQuery = z.object({
  q: z.string({ required_error: 'Enter a landline number to search' }).trim().min(1, 'Enter a landline number to search').max(60, 'Search text is too long'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

const suggestQuery = z.object({
  q: z.string().trim().min(1).max(60),
});

module.exports = { searchQuery, suggestQuery };
