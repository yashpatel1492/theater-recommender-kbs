const express = require('express');
const router = express.Router();
const { buildSnapshot } = require('../data/snapshot');
const { filterByRadius } = require('../utils/geo');
const theaterAdapter = require('../adapters/theaterAdapter');
const showtimeAdapter = require('../adapters/showtimeAdapter');
const { buildFacts } = require('../kbs/factBuilder');
const { rankTheatersViaCLIPS } = require('../kbs/clipsEngine');
const cache = require('../cache/cache');

/**
 * POST /api/recommend
 *
 * Body (all fields optional except location):
 * {
 *   location: { lat: number, lng: number },
 *   radius: number,          // miles, default 5
 *   groupType: string,       // "solo" | "couple" | "family" | "friends"
 *   prefFormat: string,      // "any" | "IMAX" | "Dolby" | "Standard"
 *   needsAccessibility: bool,
 *   timeWindowMinutes: number | null,   // e.g. 120 = "show within 2 hrs"
 *   topN: number             // how many results to return, default 5
 * }
 *
 * Returns ranked recommendation objects with KBS score and explanation traces.
 */
router.post('/', async (req, res) => {
  const {
    location,
    radius = parseFloat(process.env.RADIUS_MILES) || 5,
    groupType = 'solo',
    prefFormat = 'any',
    needsAccessibility = false,
    timeWindowMinutes = null,
    topN = 5,
    targetDate = null,   // ISO date string e.g. "2026-03-19"
  } = req.body;

  if (!location || isNaN(location.lat) || isNaN(location.lng)) {
    return res.status(400).json({ error: 'location.lat and location.lng are required' });
  }

  const { lat, lng } = location;

  // Cache key includes user preferences so different prefs get fresh scores
  const dateKey = targetDate || new Date().toDateString();
  const cacheKey = `recommend:${lat.toFixed(4)}:${lng.toFixed(4)}:${radius}:${groupType}:${prefFormat}:${needsAccessibility}:${timeWindowMinutes}:${dateKey}`;
  if (cache.has(cacheKey)) {
    const cached = cache.get(cacheKey);
    return res.json({ ...cached, cached: true });
  }

  const userContext = { groupType, prefFormat, needsAccessibility, timeWindowMinutes };

  // 1. Get seeded snapshot (theater + showtimes for the target date)
  const snapshot = await buildSnapshot(targetDate);

  // 2. Filter to theaters within radius, annotate with distanceMiles
  const nearbyRaw = filterByRadius(snapshot, lat, lng, radius);
  if (!nearbyRaw.length) {
    return res.json({
      recommendations: [],
      count: 0,
      message: `No AMC theaters found within ${radius} miles. Try increasing the radius.`,
      radiusMiles: radius,
    });
  }

  // 3. Normalize theaters and showtimes via adapters
  const candidates = nearbyRaw.map((rawTheater) => {
    const theater = theaterAdapter.normalize(rawTheater);
    const showtimes = (rawTheater.showtimes || []).map(showtimeAdapter.normalize);

    // 4. Build KBS facts for this theater
    const facts = buildFacts(theater, showtimes, userContext, targetDate);

    return { theater, showtimes, facts };
  });

  // 5. Run CLIPS forward-chaining engine — rank all candidates
  const ranked = await rankTheatersViaCLIPS(candidates);

  // 6. Return top N with full explanation traces
  const recommendations = ranked.slice(0, topN);
  const result = {
    recommendations,
    count: recommendations.length,
    totalCandidates: candidates.length,
    radiusMiles: radius,
    userContext,
    targetDate: targetDate || new Date().toISOString().slice(0, 10),
    generatedAt: new Date().toISOString(),
    cached: false,
  };

  cache.set(cacheKey, result, 2 * 60 * 1000); // cache 2 minutes
  res.json(result);
});

module.exports = router;
