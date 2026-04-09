import React from 'react';

const MPAA_COLORS = {
  G: '#22c55e',
  PG: '#3b82f6',
  'PG-13': '#f5c518',
  R: '#ef4444',
  'NC-17': '#7c3aed',
};

export default function MovieFilter({ movies, selectedMovie, onSelect }) {
  if (!movies || movies.length === 0) return null;

  return (
    <div className="movie-filter">
      <div className="movie-filter__header">
        <span className="movie-filter__label">🎬 Filter by Movie</span>
        {selectedMovie && (
          <button className="movie-filter__clear" onClick={() => onSelect(null)}>
            Clear
          </button>
        )}
      </div>
      <div className="movie-filter__pills">
        <button
          className={`movie-pill ${!selectedMovie ? 'movie-pill--active' : ''}`}
          onClick={() => onSelect(null)}
        >
          All Movies
        </button>
        {movies.map((m) => (
          <button
            key={m.movieId}
            className={`movie-pill ${selectedMovie?.movieId === m.movieId ? 'movie-pill--active' : ''}`}
            onClick={() => onSelect(m)}
            title={`${m.movieGenre} · ${m.movieMpaaRating}`}
          >
            {m.movieTitle}
            <span
              className="movie-pill__rating"
              style={{ background: MPAA_COLORS[m.movieMpaaRating] || '#666' }}
            >
              {m.movieMpaaRating}
            </span>
          </button>
        ))}
      </div>
      {selectedMovie && (
        <p className="movie-filter__note">
          Showing theaters with <strong>{selectedMovie.movieTitle}</strong> today
        </p>
      )}
    </div>
  );
}
