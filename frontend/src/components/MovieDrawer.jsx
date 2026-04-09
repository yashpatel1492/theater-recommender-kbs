import React, { useEffect, useState } from 'react';
import { fetchMovie } from '../api';

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function getRTValue(ratings) {
  const rt = (ratings || []).find((r) => r.Source === 'Rotten Tomatoes');
  return rt?.Value || null;
}

function getMetaValue(ratings) {
  const m = (ratings || []).find((r) => r.Source === 'Metacritic');
  return m?.Value || null;
}

export default function MovieDrawer({ showtime, theater, onClose }) {
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!showtime?.movieTitle) return;
    setMovie(null);
    setLoading(true);
    setError(null);
    fetchMovie(showtime.movieTitle)
      .then(setMovie)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [showtime?.movieId]);

  if (!showtime) return null;

  const rt = getRTValue(movie?.Ratings);
  const meta = getMetaValue(movie?.Ratings);
  const hasPoster = movie?.Poster && movie.Poster !== 'N/A';

  return (
    <div className="movie-drawer">
      <div className="movie-drawer__overlay" onClick={onClose} />
      <div className="movie-drawer__panel">
        {/* Header */}
        <div className="movie-drawer__header">
          <span className="movie-drawer__label">Movie Details</span>
          <button className="drawer-close-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {loading && (
          <div className="drawer-loading">
            <div className="spinner" />
            <p>Loading movie details…</p>
          </div>
        )}

        {!loading && (
          <div className="drawer-body">
            {/* Hero: poster + basic info */}
            <div className="drawer-hero">
              {hasPoster ? (
                <img src={movie.Poster} alt={movie.Title} className="drawer-poster" />
              ) : (
                <div className="drawer-poster-placeholder">🎬</div>
              )}
              <div className="drawer-hero-text">
                <h2 className="drawer-title">{movie?.Title || showtime.movieTitle}</h2>
                <div className="drawer-tags">
                  {(movie?.Rated || showtime.movieMpaaRating) && (
                    <span className="tag tag--rated">{movie?.Rated || showtime.movieMpaaRating}</span>
                  )}
                  {(movie?.Runtime || showtime.movieRuntime) && (
                    <span className="tag">{movie?.Runtime || `${showtime.movieRuntime} min`}</span>
                  )}
                  {movie?.Year && <span className="tag">{movie.Year}</span>}
                </div>
                {(movie?.Genre || showtime.movieGenre) && (
                  <p className="drawer-genre">{movie?.Genre || showtime.movieGenre}</p>
                )}
                {/* Ratings row */}
                <div className="drawer-ratings">
                  {movie?.imdbRating && movie.imdbRating !== 'N/A' && (
                    <div className="rating-chip rating-chip--imdb">
                      <span className="rating-chip__icon">⭐</span>
                      <div>
                        <div className="rating-chip__val">{movie.imdbRating}/10</div>
                        <div className="rating-chip__src">IMDb</div>
                      </div>
                    </div>
                  )}
                  {rt && (
                    <div className="rating-chip rating-chip--rt">
                      <span className="rating-chip__icon">🍅</span>
                      <div>
                        <div className="rating-chip__val">{rt}</div>
                        <div className="rating-chip__src">Rotten Tomatoes</div>
                      </div>
                    </div>
                  )}
                  {meta && (
                    <div className="rating-chip rating-chip--meta">
                      <span className="rating-chip__icon">📊</span>
                      <div>
                        <div className="rating-chip__val">{meta}</div>
                        <div className="rating-chip__src">Metacritic</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Plot */}
            {movie?.Plot && movie.Plot !== 'N/A' && (
              <div className="drawer-section">
                <h3 className="drawer-section-title">Synopsis</h3>
                <p className="drawer-plot">{movie.Plot}</p>
              </div>
            )}

            {error && (
              <p className="drawer-error">⚠ Could not load full details — add OMDB_API_KEY to backend .env</p>
            )}

            {/* Cast & Crew */}
            {(movie?.Director || movie?.Actors) && (
              <div className="drawer-section">
                <h3 className="drawer-section-title">Cast & Crew</h3>
                {movie.Director && movie.Director !== 'N/A' && (
                  <div className="detail-row">
                    <span className="detail-label">Director</span>
                    <span className="detail-value">{movie.Director}</span>
                  </div>
                )}
                {movie.Actors && movie.Actors !== 'N/A' && (
                  <div className="detail-row">
                    <span className="detail-label">Cast</span>
                    <span className="detail-value">{movie.Actors}</span>
                  </div>
                )}
                {movie.Awards && movie.Awards !== 'N/A' && (
                  <div className="detail-row">
                    <span className="detail-label">Awards</span>
                    <span className="detail-value">{movie.Awards}</span>
                  </div>
                )}
              </div>
            )}

            {/* Selected showtime */}
            <div className="drawer-section drawer-section--showtime">
              <h3 className="drawer-section-title">Selected Showtime</h3>
              <div className="selected-showtime-card">
                <div className="selected-showtime-card__time">
                  <span className={`showtime-chip showtime-chip--${showtime.format?.toLowerCase()}`}>
                    {formatTime(showtime.startTime)}
                    {showtime.format !== 'Standard' && <sup>{showtime.format}</sup>}
                  </span>
                </div>
                <div className="selected-showtime-card__info">
                  <p className="theater-name-sm">{theater?.name}</p>
                  <p className="theater-addr-sm">{theater?.address}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
