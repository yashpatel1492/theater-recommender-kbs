const express = require('express');
const router = express.Router();
const { buildSnapshot } = require('../data/snapshot');
const showtimeAdapter = require('../adapters/showtimeAdapter');
const cache = require('../cache/cache');

/**
 * GET /api/theaters/:id/showtimes
 *
 * Returns today's showtimes for the specified theater.
 */
router.get('/:id/showtimes', async (req, res) => {
  const { id } = req.params;
  const targetDate = req.query.date || null;
  const dateKey = targetDate || new Date().toDateString();
  const cacheKey = `showtimes:${id}:${dateKey}`;

  if (cache.has(cacheKey)) {
    return res.json(cache.get(cacheKey));
  }

  const snapshot = await buildSnapshot(targetDate);
  const theaterData = snapshot.find((t) => t.theaterId === id);

  if (!theaterData) {
    return res.status(404).json({ error: `Theater not found: ${id}` });
  }

  const showtimes = (theaterData.showtimes || []).map(showtimeAdapter.normalize);

  const result = { theaterId: id, theaterName: theaterData.name, showtimes };
  cache.set(cacheKey, result, 10 * 60 * 1000); // cache 10 minutes

  res.json(result);
});

module.exports = router;
