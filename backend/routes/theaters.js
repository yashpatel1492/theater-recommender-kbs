const express = require('express');
const router = express.Router();
const { buildSnapshot } = require('../data/snapshot');
const { filterByRadius } = require('../utils/geo');
const theaterAdapter = require('../adapters/theaterAdapter');
const cache = require('../cache/cache');

/**
 * GET /api/theaters?lat=&lng=&radius=
 *
 * Returns AMC theaters within `radius` miles (default 5) of the given
 * coordinates, each annotated with distanceMiles.
 */
router.get('/', async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const radius = parseFloat(req.query.radius) || parseFloat(process.env.RADIUS_MILES) || 5;

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ error: 'lat and lng are required numeric parameters' });
  }

  const cacheKey = `theaters:${lat.toFixed(4)}:${lng.toFixed(4)}:${radius}`;
  if (cache.has(cacheKey)) {
    return res.json(cache.get(cacheKey));
  }

  // Use seeded snapshot — swap this section for a live API call if available
  const snapshot = await buildSnapshot();
  const raw = snapshot.map((t) => ({ ...t })); // strip showtimes from theater list
  const theaters = filterByRadius(raw, lat, lng, radius).map(theaterAdapter.normalize);

  const result = { theaters, count: theaters.length, radiusMiles: radius };
  cache.set(cacheKey, result, 5 * 60 * 1000); // cache 5 minutes

  res.json(result);
});

module.exports = router;
