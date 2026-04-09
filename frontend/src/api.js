/**
 * API client — thin wrappers around the backend REST endpoints.
 * All requests go through Vite's proxy to /api → localhost:3001/api.
 */

const BASE = '/api';

async function handleResponse(res) {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

/** Geocode an address / ZIP / neighborhood to { lat, lng, displayName }. */
export async function geocodeAddress(query) {
  const res = await fetch(`${BASE}/geocode?q=${encodeURIComponent(query)}`);
  return handleResponse(res);
}

/** Get nearby AMC theaters for a location. */
export async function getTheaters(lat, lng, radius = 5) {
  const res = await fetch(`${BASE}/theaters?lat=${lat}&lng=${lng}&radius=${radius}`);
  return handleResponse(res);
}

/** Fetch movie details from OMDB (proxied through backend). */
export async function fetchMovie(title) {
  const res = await fetch(`${BASE}/movies/search?title=${encodeURIComponent(title)}`);
  return handleResponse(res);
}

/** Get showtimes for a specific theater on a given date (YYYY-MM-DD, defaults to today). */
export async function getShowtimes(theaterId, date) {
  const qs = date ? `?date=${encodeURIComponent(date)}` : '';
  const res = await fetch(`${BASE}/theaters/${encodeURIComponent(theaterId)}/showtimes${qs}`);
  return handleResponse(res);
}

/**
 * Get ranked KBS recommendations.
 * @param {{ lat, lng }} location
 * @param {object} preferences  — { radius, groupType, prefFormat, needsAccessibility, timeWindowMinutes }
 */
export async function getRecommendations(location, preferences = {}) {
  const res = await fetch(`${BASE}/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ location, ...preferences }),
  });
  return handleResponse(res);
}
