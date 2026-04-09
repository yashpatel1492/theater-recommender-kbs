import React from 'react';

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function RatingStars({ rating }) {
  if (!rating) return null;
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span className="stars" title={`${rating} stars`}>
      {'★'.repeat(full)}{half ? '½' : ''}{'☆'.repeat(5 - full - (half ? 1 : 0))}
    </span>
  );
}

function groupByMovie(showtimes) {
  const now = new Date();
  const future = (showtimes || []).filter((s) => new Date(s.startTime) > now && !s.canceled);
  const map = {};
  future.forEach((s) => {
    if (!map[s.movieTitle]) map[s.movieTitle] = [];
    map[s.movieTitle].push(s);
  });
  return Object.entries(map).map(([movie, shows]) => ({
    movie,
    movieId: shows[0].movieId,
    shows: shows.sort((a, b) => new Date(a.startTime) - new Date(b.startTime)),
  }));
}

export default function TheaterList({
  theaters,
  selectedTheater,
  recommendations,
  showtimesMap,
  comparisonSet,
  filterMovie,
  onSelectTheater,
  onLoadShowtimes,
  onToggleComparison,
  onShowtimeClick,
}) {
  if (!theaters || theaters.length === 0) {
    return (
      <div className="theater-list theater-list--empty">
        <p>No theaters found. Try adjusting your location or radius.</p>
      </div>
    );
  }

  const recMap = {};
  (recommendations || []).forEach((r) => { recMap[r.theaterId] = r; });

  const sorted = [...theaters].sort((a, b) => {
    const ra = recMap[a.theaterId], rb = recMap[b.theaterId];
    if (ra && rb) return ra.rank - rb.rank;
    if (ra) return -1;
    if (rb) return 1;
    return (a.distanceMiles || 0) - (b.distanceMiles || 0);
  });

  return (
    <div className="theater-list">
      {sorted.map((theater) => {
        const isSelected = selectedTheater?.theaterId === theater.theaterId;
        const rec = recMap[theater.theaterId];
        const rawShowtimes = showtimesMap?.[theater.theaterId];
        const showtimes = filterMovie && rawShowtimes
          ? rawShowtimes.filter((s) => s.movieId === filterMovie.movieId)
          : rawShowtimes;
        const inComparison = comparisonSet?.has(theater.theaterId);

        return (
          <div
            key={theater.theaterId}
            className={`theater-card ${isSelected ? 'theater-card--selected' : ''} ${rec ? 'theater-card--recommended' : ''} ${inComparison ? 'theater-card--comparing' : ''}`}
            onClick={() => onSelectTheater(theater)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onSelectTheater(theater)}
          >
            {rec && <div className="theater-card__rank">#{rec.rank}</div>}

            <div className="theater-card__header">
              <div>
                <h3 className="theater-card__name">{theater.name}</h3>
                <p className="theater-card__address">{theater.address}</p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                {rec && (
                  <div className="theater-card__score">
                    <span className="score-value">{rec.score}</span>
                    <span className="score-label">pts</span>
                  </div>
                )}
                {rec && (
                  <button
                    className={`btn btn--toggle btn--sm compare-btn ${inComparison ? 'btn--active' : ''}`}
                    onClick={(e) => { e.stopPropagation(); onToggleComparison(rec); }}
                    title={inComparison ? 'Remove from comparison' : 'Add to comparison'}
                  >
                    {inComparison ? '✓' : '⊕'}
                  </button>
                )}
              </div>
            </div>

            <div className="theater-card__meta">
              {theater.distanceMiles != null && <span className="meta-item">📍 {theater.distanceMiles.toFixed(1)} mi</span>}
              {theater.rating && (
                <span className="meta-item">
                  <RatingStars rating={theater.rating} /> {theater.rating}
                  {theater.reviewCount && <span className="review-count"> ({theater.reviewCount.toLocaleString()})</span>}
                </span>
              )}
            </div>

            {theater.amenities?.length > 0 && (
              <div className="theater-card__amenities">
                {theater.amenities.map((a) => (
                  <span key={a} className={`badge badge--${a.toLowerCase()}`}>{a}</span>
                ))}
              </div>
            )}

            {rec?.reasons?.length > 0 && (
              <div className="theater-card__reasons">
                {rec.reasons.slice(0, 3).map((r) => (
                  <div key={r.ruleId} className={`reason reason--${r.scoreDelta >= 0 ? 'positive' : 'negative'}`}>
                    <span className="reason__delta">{r.scoreDelta > 0 ? '+' : ''}{r.scoreDelta}</span>
                    <span className="reason__text">{r.reason}</span>
                  </div>
                ))}
                {rec.reasons.length > 3 && <div className="reason reason--more">+{rec.reasons.length - 3} more reasons</div>}
              </div>
            )}

            {/* Inline showtimes (expanded on select) */}
            {isSelected && (
              <div className="theater-card__showtimes" onClick={(e) => e.stopPropagation()}>
                {!showtimes ? (
                  <button className="btn btn--sm btn--secondary" onClick={() => onLoadShowtimes(theater.theaterId)}>
                    Load Today's Showtimes
                  </button>
                ) : showtimes.length === 0 ? (
                  <p className="no-showtimes">No upcoming showtimes today.</p>
                ) : (
                  <div className="showtime-grid">
                    {groupByMovie(showtimes).map(({ movie, shows }) => (
                      <div key={movie} className="showtime-movie">
                        <span className="showtime-movie__title">{movie}</span>
                        <div className="showtime-movie__times">
                          {shows.map((s) => (
                            <button
                              key={s.showtimeId}
                              className={`showtime-chip showtime-chip--${s.format.toLowerCase()} showtime-chip--btn`}
                              title={`${s.format} — click for movie details`}
                              onClick={() => onShowtimeClick(s, theater)}
                            >
                              {formatTime(s.startTime)}
                              {s.format !== 'Standard' && <sup>{s.format}</sup>}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
