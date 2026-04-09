/**
 * Seeded LA-area AMC theater dataset.
 * Showtimes are generated dynamically relative to the current date so the
 * demo always shows today's schedule.
 *
 * Movies: pulled from TMDB "Now Playing" when TMDB_API_KEY is set in .env.
 * Falls back to FALLBACK_MOVIES when the key is absent or the API is unreachable.
 */

const { getNowPlayingMovies } = require('../services/movieService');

const THEATERS = [
  {
    theaterId: 'amc-century-city',
    name: 'AMC Century City 15',
    chain: 'AMC',
    address: '10250 Santa Monica Blvd, Los Angeles, CA 90067',
    lat: 34.0575,
    lng: -118.4179,
    rating: 4.3,
    reviewCount: 2840,
    amenities: ['IMAX', 'Dolby', 'Recliners', 'ReservedSeating'],
    formats: ['Standard', 'IMAX', 'Dolby'],
    phone: '(310) 289-4262',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-century-city-15',
  },
  {
    theaterId: 'amc-citywalk',
    name: 'AMC Universal CityWalk Stadium 19 + IMAX',
    chain: 'AMC',
    address: '100 Universal City Plaza, Universal City, CA 91608',
    lat: 34.1381,
    lng: -118.3534,
    rating: 4.4,
    reviewCount: 3120,
    amenities: ['IMAX', 'Dolby', 'ReservedSeating', 'Parking'],
    formats: ['Standard', 'IMAX', 'Dolby'],
    phone: '(818) 508-0711',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-universal-citywalk-19',
  },
  {
    theaterId: 'amc-burbank-16',
    name: 'AMC Burbank 16',
    chain: 'AMC',
    address: '125 E Palm Ave, Burbank, CA 91502',
    lat: 34.1808,
    lng: -118.3089,
    rating: 4.2,
    reviewCount: 1560,
    amenities: ['Dolby', 'Recliners', 'ReservedSeating'],
    formats: ['Standard', 'Dolby'],
    phone: '(818) 953-9809',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-burbank-16',
  },
  {
    theaterId: 'amc-santa-monica-7',
    name: 'AMC Santa Monica 7',
    chain: 'AMC',
    address: '1310 3rd Street Promenade, Santa Monica, CA 90401',
    lat: 34.0195,
    lng: -118.4912,
    rating: 4.1,
    reviewCount: 980,
    amenities: ['ReservedSeating'],
    formats: ['Standard'],
    phone: '(310) 451-9440',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-santa-monica-7',
  },
  {
    theaterId: 'amc-culver-city-12',
    name: 'AMC Westfield Culver City 12',
    chain: 'AMC',
    address: '9840 Washington Blvd, Culver City, CA 90232',
    lat: 34.0214,
    lng: -118.4012,
    rating: 4.0,
    reviewCount: 720,
    amenities: ['Dolby', 'Recliners'],
    formats: ['Standard', 'Dolby'],
    phone: '(310) 839-3456',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-westfield-culver-city-12',
  },
  {
    theaterId: 'amc-marina-pacifica-12',
    name: 'AMC Marina Pacifica 12',
    chain: 'AMC',
    address: '6346 E Pacific Coast Hwy, Long Beach, CA 90803',
    lat: 33.7702,
    lng: -118.1228,
    rating: 4.2,
    reviewCount: 890,
    amenities: ['Recliners'],
    formats: ['Standard'],
    phone: '(562) 596-5155',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-marina-pacifica-12',
  },
  {
    theaterId: 'amc-del-amo-18',
    name: 'AMC Del Amo Fashion Center 18',
    chain: 'AMC',
    address: '21525 Hawthorne Blvd, Torrance, CA 90503',
    lat: 33.8348,
    lng: -118.3545,
    rating: 4.5,
    reviewCount: 1890,
    amenities: ['IMAX', 'Recliners', 'ReservedSeating'],
    formats: ['Standard', 'IMAX'],
    phone: '(310) 371-7444',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-del-amo-18',
  },
  {
    theaterId: 'amc-promenade-16',
    name: 'AMC Promenade 16 at Westfield',
    chain: 'AMC',
    address: '21801 Oxnard St, Woodland Hills, CA 91367',
    lat: 34.1745,
    lng: -118.6012,
    rating: 4.3,
    reviewCount: 1230,
    amenities: ['Dolby', 'IMAX', 'Recliners'],
    formats: ['Standard', 'IMAX', 'Dolby'],
    phone: '(818) 888-6868',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-promenade-16',
  },
  {
    theaterId: 'amc-covina-17',
    name: 'AMC Covina 17',
    chain: 'AMC',
    address: '1414 N Azusa Ave, Covina, CA 91722',
    lat: 34.0966,
    lng: -117.8878,
    rating: 4.2,
    reviewCount: 780,
    amenities: ['Dolby', 'Recliners'],
    formats: ['Standard', 'Dolby'],
    phone: '(626) 331-7200',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-covina-17',
  },
  {
    theaterId: 'amc-topanga-12',
    name: 'AMC Topanga 12',
    chain: 'AMC',
    address: '6600 Topanga Canyon Blvd, Canoga Park, CA 91303',
    lat: 34.1862,
    lng: -118.5948,
    rating: 4.1,
    reviewCount: 650,
    amenities: ['ReservedSeating'],
    formats: ['Standard'],
    phone: '(818) 340-6200',
    website: 'https://www.amctheatres.com/movie-theatres/los-angeles/amc-topanga-12',
  },
];

const FALLBACK_MOVIES = [
  {
    movieId: 'avatar-fire-and-ash',
    title: 'Avatar: Fire and Ash',
    genre: 'Action, Sci-Fi',
    mpaaRating: 'PG-13',
    runtime: 157,
    formats: ['Standard', 'IMAX', 'Dolby'],
  },
  {
    movieId: 'mission-impossible-final-reckoning',
    title: 'Mission: Impossible – The Final Reckoning',
    genre: 'Action, Thriller',
    mpaaRating: 'PG-13',
    runtime: 169,
    formats: ['Standard', 'IMAX', 'Dolby'],
  },
  {
    movieId: 'jurassic-world-rebirth',
    title: 'Jurassic World Rebirth',
    genre: 'Action, Sci-Fi',
    mpaaRating: 'PG-13',
    runtime: 124,
    formats: ['Standard', 'IMAX'],
  },
  {
    movieId: 'fantastic-four',
    title: 'The Fantastic Four: First Steps',
    genre: 'Action, Superhero',
    mpaaRating: 'PG-13',
    runtime: 130,
    formats: ['Standard', 'IMAX', 'Dolby'],
  },
  {
    movieId: 'superman-2025',
    title: 'Superman',
    genre: 'Action, Superhero',
    mpaaRating: 'PG-13',
    runtime: 128,
    formats: ['Standard', 'IMAX', 'Dolby'],
  },
  {
    movieId: 'wicked-for-good',
    title: 'Wicked: For Good',
    genre: 'Drama, Musical',
    mpaaRating: 'PG',
    runtime: 145,
    formats: ['Standard', 'Dolby'],
  },
  {
    movieId: 'thunderbolts',
    title: 'Thunderbolts*',
    genre: 'Action, Superhero',
    mpaaRating: 'PG-13',
    runtime: 127,
    formats: ['Standard', 'IMAX', 'Dolby'],
  },
  {
    movieId: 'minecraft-movie',
    title: 'A Minecraft Movie',
    genre: 'Animation, Adventure',
    mpaaRating: 'PG',
    runtime: 101,
    formats: ['Standard', 'Dolby'],
  },
];

// Daily showtime slots (hour, minute)
const TIME_SLOTS = [
  [10, 30],
  [11, 45],
  [13, 0],
  [14, 15],
  [15, 30],
  [17, 0],
  [18, 30],
  [20, 0],
  [21, 30],
  [23, 0],
];

/**
 * Generate deterministic showtimes for a theater for a given date.
 * Each theater gets 3-4 movies assigned by index so showtime coverage varies
 * across theaters, which exercises the rule engine.
 * @param {Date} targetDate - the date to generate showtimes for (defaults to today)
 */
function generateShowtimesForTheater(theater, theaterIdx, targetDate, movies) {
  const showtimes = [];
  const movieList = movies && movies.length ? movies : FALLBACK_MOVIES;
  const numMovies = 3 + (theaterIdx % 2); // 3 or 4 movies per theater
  const base = targetDate instanceof Date ? targetDate : new Date();

  // Select movies deterministically by theater index
  const selectedMovies = [];
  for (let i = 0; i < numMovies; i++) {
    const movie = movieList[(theaterIdx * 2 + i * 3) % movieList.length];
    if (!selectedMovies.find((m) => m.movieId === movie.movieId)) {
      selectedMovies.push(movie);
    }
  }
  // Fill up to numMovies if dedup removed any
  for (let i = 0; selectedMovies.length < numMovies && i < movieList.length; i++) {
    const movie = movieList[i];
    if (!selectedMovies.find((m) => m.movieId === movie.movieId)) {
      selectedMovies.push(movie);
    }
  }

  selectedMovies.forEach((movie, mIdx) => {
    const availableFormats = movie.formats.filter((f) => theater.formats.includes(f));
    if (!availableFormats.length) availableFormats.push('Standard');

    // Assign time slots to this movie (round-robin by movie index)
    const movieSlots = TIME_SLOTS.filter((_, slotIdx) => slotIdx % selectedMovies.length === mIdx);

    movieSlots.forEach((slot, slotIdx) => {
      const format = availableFormats[slotIdx % availableFormats.length];
      const startTime = new Date(
        base.getFullYear(),
        base.getMonth(),
        base.getDate(),
        slot[0],
        slot[1],
        0,
        0
      );

      showtimes.push({
        showtimeId: `${theater.theaterId}-${movie.movieId}-${format.toLowerCase()}-${slot[0]}${String(slot[1]).padStart(2, '0')}`,
        theaterId: theater.theaterId,
        movieId: movie.movieId,
        movieTitle: movie.title,
        movieMpaaRating: movie.mpaaRating,
        movieGenre: movie.genre,
        movieRuntime: movie.runtime,
        format,
        startTime: startTime.toISOString(),
        soldOut: false,
        canceled: false,
      });
    });
  });

  return showtimes.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
}

/**
 * Build the full snapshot: theaters with their showtimes for the given date.
 * Tries TMDB for live "now playing" movies; falls back to FALLBACK_MOVIES.
 * @param {Date|string} targetDate - date to generate showtimes for (defaults to today)
 */
async function buildSnapshot(targetDate) {
  const date = targetDate ? new Date(targetDate + 'T12:00:00') : new Date();

  // Try live movies first, fall back silently
  let movies = FALLBACK_MOVIES;
  try {
    const live = await getNowPlayingMovies();
    if (live && live.length) movies = live;
  } catch { /* use fallback */ }

  return THEATERS.map((theater, idx) => ({
    ...theater,
    showtimes: generateShowtimesForTheater(theater, idx, date, movies),
  }));
}

module.exports = { THEATERS, MOVIES: FALLBACK_MOVIES, buildSnapshot };
