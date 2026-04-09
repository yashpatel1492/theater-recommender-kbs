const express = require('express');
const router = express.Router();
const axios = require('axios');
const { MOVIES } = require('../data/snapshot');
const { getNowPlayingMovies } = require('../services/movieService');
const cache = require('../cache/cache');

/**
 * GET /api/movies/search?title=
 *
 * Proxies to OMDB API (keeps API key server-side).
 * Falls back to seeded movie data when OMDB_API_KEY is not configured.
 */
router.get('/search', async (req, res) => {
  const { title } = req.query;
  if (!title) return res.status(400).json({ error: 'title query parameter is required' });

  const cacheKey = `movie:${title.toLowerCase()}`;
  if (cache.has(cacheKey)) return res.json(cache.get(cacheKey));

  const apiKey = process.env.OMDB_API_KEY;

  // --- Fallback: check TMDB cache then seeded data ---
  if (!apiKey) {
    // Try TMDB-cached movies first (populated if TMDB_API_KEY is set)
    let allMovies = [...MOVIES];
    try {
      const live = await getNowPlayingMovies();
      if (live && live.length) allMovies = live;
    } catch { /* ignore */ }

    const found = allMovies.find((m) =>
      m.title.toLowerCase().includes(title.toLowerCase()) ||
      title.toLowerCase().includes(m.title.toLowerCase())
    );
    if (found) {
      const result = {
        Title: found.title,
        Genre: found.genre,
        Rated: found.mpaaRating,
        Runtime: `${found.runtime} min`,
        Poster: found.posterPath || null,
        Plot: found.overview || null,
        source: found.tmdbId ? 'tmdb' : 'seeded',
        Response: 'True',
      };
      cache.set(cacheKey, result, 60 * 60 * 1000);
      return res.json(result);
    }
    return res.status(404).json({ error: 'OMDB_API_KEY not configured and movie not found in cache' });
  }

  // --- Live OMDB ---
  try {
    const params = new URLSearchParams({ t: title, apikey: apiKey, plot: 'short' });
    const { data } = await axios.get(`https://www.omdbapi.com/?${params}`);

    if (data.Response === 'False') {
      // OMDB doesn't know this movie (too new) — fall back to TMDB/seeded data
      throw new Error('OMDB_NOT_FOUND');
    }

    cache.set(cacheKey, data, 24 * 60 * 60 * 1000); // cache 24h
    return res.json(data);
  } catch (err) {
    if (err.message !== 'OMDB_NOT_FOUND') {
      console.error('OMDB error:', err.message);
    }
    // Fall back to TMDB-cached or seeded data so we can still show the poster
    let allMovies = [...MOVIES];
    try {
      const live = await getNowPlayingMovies();
      if (live && live.length) allMovies = live;
    } catch { /* ignore */ }

    const found = allMovies.find((m) =>
      m.title.toLowerCase().includes(title.toLowerCase()) ||
      title.toLowerCase().includes(m.title.toLowerCase())
    );
    if (found) {
      const result = {
        Title: found.title,
        Genre: found.genre,
        Rated: found.mpaaRating,
        Runtime: `${found.runtime} min`,
        Poster: found.posterPath || null,
        Plot: found.overview || null,
        source: found.tmdbId ? 'tmdb' : 'seeded',
        Response: 'True',
      };
      cache.set(cacheKey, result, 60 * 60 * 1000);
      return res.json(result);
    }
    res.status(404).json({ error: 'Movie not found in OMDB or TMDB' });
  }
});

module.exports = router;
