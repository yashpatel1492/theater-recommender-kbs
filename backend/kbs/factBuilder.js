/**
 * KBS Fact Builder
 *
 * Converts a normalized Theater + its Showtimes + the UserContext into a flat
 * "facts" object that the rule engine can evaluate against.
 *
 * Derived facts computed here:
 *   nextShowtimeMinutes  — minutes until the next upcoming showtime (null = none today)
 *   showtimeCountToday   — total non-canceled, non-sold-out showtimes remaining
 *   showtimesAvailable   — true when showtimes array is non-empty
 *   hasFamilyShowtime    — PG/G movie with a show before 20:00 still upcoming
 *   hasEveningShowtime   — any show at 18:00 or later still upcoming
 *   preferredFormatAvailable — user's requested format appears in a future show
 *   hasIMAX / hasDolby / hasRecliners / hasReservedSeating / hasParking
 */

const FAMILY_RATINGS = new Set(['G', 'PG']);

function buildFacts(theater, showtimes, userContext, targetDate) {
  // For today: use actual current time so "next show" is accurate.
  // For future/past dates: use start of that day so all shows appear upcoming.
  const isToday = (() => {
    const d = targetDate ? new Date(targetDate + 'T12:00:00') : new Date();
    const t = new Date();
    return d.toDateString() === t.toDateString();
  })();
  const now = isToday ? new Date() : (() => {
    const d = new Date(targetDate + 'T12:00:00');
    d.setHours(0, 0, 0, 0);
    return d;
  })();

  const {
    groupType = 'solo',
    prefFormat = 'any',
    needsAccessibility = false,
    timeWindowMinutes = null, // e.g. 120 means "show must start within 2 hours"
  } = userContext;

  // --- Amenity booleans ---
  const amenities = new Set(theater.amenities || []);
  const hasIMAX = amenities.has('IMAX');
  const hasDolby = amenities.has('Dolby');
  const hasRecliners = amenities.has('Recliners');
  const hasReservedSeating = amenities.has('ReservedSeating');
  const hasParking = amenities.has('Parking');

  // --- Showtime-derived facts ---
  const futureShows = (showtimes || []).filter((s) => {
    if (s.canceled || s.soldOut) return false;
    const start = new Date(s.startTime);
    return start > now;
  });

  const showtimesAvailable = (showtimes || []).length > 0;
  const showtimeCountToday = futureShows.length;

  // Minutes to next upcoming show
  let nextShowtimeMinutes = null;
  if (futureShows.length > 0) {
    const earliest = futureShows.reduce((a, b) =>
      new Date(a.startTime) < new Date(b.startTime) ? a : b
    );
    nextShowtimeMinutes = Math.round((new Date(earliest.startTime) - now) / 60000);
  }

  // Family showtimes: PG/G rated + show before 20:00
  const hasFamilyShowtime = futureShows.some((s) => {
    const start = new Date(s.startTime);
    return FAMILY_RATINGS.has(s.movieMpaaRating) && start.getHours() < 20;
  });

  // Evening showtimes: any show at 18:00+
  const hasEveningShowtime = futureShows.some((s) => new Date(s.startTime).getHours() >= 18);

  // User's preferred format match
  let preferredFormatAvailable = false;
  if (prefFormat && prefFormat !== 'any') {
    preferredFormatAvailable = futureShows.some(
      (s) => s.format.toLowerCase() === prefFormat.toLowerCase()
    );
  } else {
    preferredFormatAvailable = true; // no preference → always "satisfied"
  }

  // Within time window preference
  let withinTimeWindow = true;
  if (timeWindowMinutes !== null && nextShowtimeMinutes !== null) {
    withinTimeWindow = nextShowtimeMinutes <= timeWindowMinutes;
  } else if (timeWindowMinutes !== null && nextShowtimeMinutes === null) {
    withinTimeWindow = false;
  }

  return {
    // Theater identity
    theaterId: theater.theaterId,
    name: theater.name,
    chain: theater.chain,
    address: theater.address,
    lat: theater.lat,
    lng: theater.lng,

    // Distance (set by geo filter before building facts)
    distanceMiles: theater.distanceMiles,

    // Quality signals
    rating: theater.rating,
    reviewCount: theater.reviewCount,

    // Amenity flags
    amenities: theater.amenities,
    hasIMAX,
    hasDolby,
    hasRecliners,
    hasReservedSeating,
    hasParking,

    // Showtime facts
    showtimesAvailable,
    showtimeCountToday,
    nextShowtimeMinutes,
    hasFamilyShowtime,
    hasEveningShowtime,
    preferredFormatAvailable,
    withinTimeWindow,

    // User context (copied so rules can reference them)
    groupType,
    prefFormat,
    needsAccessibility,
  };
}

module.exports = { buildFacts };
