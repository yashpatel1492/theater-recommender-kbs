/**
 * Geographic utility functions.
 */

const EARTH_RADIUS_MILES = 3958.8;

/**
 * Haversine formula — returns distance in miles between two lat/lng points.
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_MILES * 2 * Math.asin(Math.sqrt(a));
}

/**
 * Filter theaters to those within `radiusMiles` of the user location,
 * and annotate each with its `distanceMiles`.
 */
function filterByRadius(theaters, userLat, userLng, radiusMiles) {
  return theaters
    .map((t) => ({
      ...t,
      distanceMiles: parseFloat(haversineDistance(userLat, userLng, t.lat, t.lng).toFixed(2)),
    }))
    .filter((t) => t.distanceMiles <= radiusMiles)
    .sort((a, b) => a.distanceMiles - b.distanceMiles);
}

module.exports = { haversineDistance, filterByRadius };
