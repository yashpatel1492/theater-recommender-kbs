/**
 * Movie Service — fetches "Now Playing" movies from TMDB API.
 * Falls back to a small static list if TMDB_API_KEY is not configured.
 *
 * Free TMDB key: https://www.themoviedb.org/settings/api (takes ~1 min to get)
 * Add to backend/.env:  TMDB_API_KEY=your_key_here
 */

const axios = require('axios');
const cache = require('../cache/cache');

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG  = 'https://image.tmdb.org/t/p/w500';

// TMDB genre ID → readable name
const GENRE_MAP = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
  80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
  14: 'Fantasy', 27: 'Horror', 9648: 'Mystery', 10749: 'Romance',
  878: 'Sci-Fi', 53: 'Thriller', 10752: 'War', 37: 'Western',
};

// Genre IDs that tend to get IMAX / Dolby releases
const IMAX_GENRES  = new Set([28, 878, 12, 14, 10752]);
const DOLBY_GENRES = new Set([28, 878, 12, 53, 27, 18]);

function deriveFormats(genreIds = []) {
  const formats = ['Standard'];
  if (genreIds.some((id) => IMAX_GENRES.has(id)))  formats.push('IMAX');
  if (genreIds.some((id) => DOLBY_GENRES.has(id))) formats.push('Dolby');
  return formats;
}

async function fetchMovieDetails(movieId, apiKey) {
  const { data } = await axios.get(
    `${TMDB_BASE}/movie/${movieId}?api_key=${apiKey}&append_to_response=release_dates`,
    { timeout: 5000 }
  );

  // Find US MPAA certification
  const usEntry = (data.release_dates?.results || []).find((r) => r.iso_3166_1 === 'US');
  const mpaaRating =
    (usEntry?.release_dates || []).find((r) => r.certification)?.certification || 'NR';

  return { runtime: data.runtime || 120, mpaaRating };
}

/**
 * Fetch up to 10 now-playing movies from TMDB (US region).
 * Results are cached for 12 hours so the app doesn't hammer the API.
 */
async function getNowPlayingMovies() {
  const CACHE_KEY = 'tmdb:now_playing';
  if (cache.has(CACHE_KEY)) return cache.get(CACHE_KEY);

  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return null; // caller will use fallback

  try {
    const { data } = await axios.get(
      `${TMDB_BASE}/movie/now_playing?api_key=${apiKey}&language=en-US&region=US&page=1`,
      { timeout: 8000 }
    );

    const topMovies = (data.results || [])
      .filter((m) => m.original_language === 'en' && m.poster_path)
      .slice(0, 10);

    // Fetch runtime + MPAA rating in parallel (with error tolerance)
    const detailed = await Promise.all(
      topMovies.map(async (m) => {
        let runtime = 120, mpaaRating = 'NR';
        try {
          ({ runtime, mpaaRating } = await fetchMovieDetails(m.id, apiKey));
        } catch { /* use defaults */ }

        const genreIds = m.genre_ids || [];
        const genres   = genreIds.slice(0, 2).map((id) => GENRE_MAP[id]).filter(Boolean);

        return {
          movieId:     `tmdb-${m.id}`,
          title:       m.title,
          genre:       genres.join(', ') || 'Film',
          mpaaRating,
          runtime,
          formats:     deriveFormats(genreIds),
          posterPath:  m.poster_path ? `${TMDB_IMG}${m.poster_path}` : null,
          overview:    m.overview || '',
          tmdbRating:  m.vote_average,
          releaseDate: m.release_date,
          tmdbId:      m.id,
        };
      })
    );

    cache.set(CACHE_KEY, detailed, 12 * 60 * 60 * 1000); // cache 12 h
    console.log(`✓ TMDB: loaded ${detailed.length} now-playing movies`);
    return detailed;
  } catch (err) {
    console.warn('⚠ TMDB fetch failed:', err.message);
    return null; // caller uses fallback
  }
}

module.exports = { getNowPlayingMovies };
