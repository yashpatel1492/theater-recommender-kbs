/**
 * Showtime adapter — normalizes raw showtime objects into the canonical
 * internal schema consumed by the KBS fact builder.
 */

function normalize(raw) {
  return {
    showtimeId: raw.showtimeId || raw.id || '',
    theaterId: raw.theaterId || '',
    movieId: raw.movieId || raw.movie_id || '',
    movieTitle: raw.movieTitle || raw.movie?.title || raw.title || 'Unknown',
    movieMpaaRating: raw.movieMpaaRating || raw.movie?.mpaaRating || raw.rating || null,
    movieGenre: raw.movieGenre || raw.movie?.genre || null,
    movieRuntime: raw.movieRuntime || raw.movie?.runtime || null,
    format: raw.format || 'Standard',
    startTime: raw.startTime || raw.start_time || null,
    soldOut: Boolean(raw.soldOut || raw.sold_out),
    canceled: Boolean(raw.canceled),
  };
}

module.exports = { normalize };
