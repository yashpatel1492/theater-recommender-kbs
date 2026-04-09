import React, { useState, useEffect } from 'react';

const CATEGORY_ICONS = {
  distance: '📍', quality: '⭐', showtime: '🕐', preference: '🎯',
  amenity: '✨', group: '👥', accessibility: '♿', data_quality: '⚠️',
};

const CATEGORY_COLORS = {
  distance: '#3b82f6', quality: '#f5c518', showtime: '#22c55e',
  preference: '#a855f7', amenity: '#f97316', group: '#ec4899',
  accessibility: '#14b8a6', data_quality: '#ef4444',
};

const CATEGORY_LABELS = {
  distance: 'Distance', quality: 'Quality', showtime: 'Showtime',
  preference: 'Pref.', amenity: 'Amenity', group: 'Group',
  accessibility: 'Access.', data_quality: 'Data',
};

// ── Score Breakdown Chart ────────────────────────────────
function ScoreBreakdown({ reasons }) {
  const byCategory = {};
  (reasons || []).forEach((r) => {
    byCategory[r.category] = (byCategory[r.category] || 0) + r.scoreDelta;
  });
  const positive = Object.entries(byCategory).filter(([, v]) => v > 0);
  const negative = Object.entries(byCategory).filter(([, v]) => v < 0);
  const totalPos = positive.reduce((s, [, v]) => s + v, 0);
  if (!totalPos) return null;

  return (
    <div className="score-breakdown">
      <div className="score-breakdown__bar">
        {positive.map(([cat, score]) => (
          <div
            key={cat}
            className="score-breakdown__seg"
            style={{ width: `${(score / totalPos) * 100}%`, background: CATEGORY_COLORS[cat] || '#666' }}
            title={`${CATEGORY_LABELS[cat] || cat}: +${score} pts`}
          />
        ))}
      </div>
      <div className="score-breakdown__legend">
        {positive.map(([cat, score]) => (
          <span key={cat} className="legend-item">
            <span className="legend-dot" style={{ background: CATEGORY_COLORS[cat] }} />
            <span className="legend-label">{CATEGORY_LABELS[cat] || cat}</span>
            <span className="legend-val">+{score}</span>
          </span>
        ))}
        {negative.map(([cat, score]) => (
          <span key={cat} className="legend-item legend-item--neg">
            <span className="legend-dot" style={{ background: '#ef4444' }} />
            <span className="legend-label">{CATEGORY_LABELS[cat] || cat}</span>
            <span className="legend-val">{score}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Rule Trace Drawer ────────────────────────────────────
function RuleTrace({ reasons }) {
  const [open, setOpen] = useState(false);
  if (!reasons?.length) return null;
  return (
    <div className="rule-trace">
      <button className="rule-trace__toggle" onClick={() => setOpen((o) => !o)}>
        {open ? '▾' : '▸'} Why this recommendation? ({reasons.length} rules)
      </button>
      {open && (
        <div className="rule-trace__list">
          {reasons.map((r) => (
            <div key={r.ruleId} className={`trace-row trace-row--${r.scoreDelta >= 0 ? 'positive' : 'negative'}`}>
              <span className="trace-row__icon">{CATEGORY_ICONS[r.category] || '•'}</span>
              <span className="trace-row__reason">{r.reason}</span>
              <span className="trace-row__delta">{r.scoreDelta > 0 ? '+' : ''}{r.scoreDelta}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────
function ScoreBadge({ score }) {
  const color = score >= 70 ? '#22c55e' : score >= 45 ? '#eab308' : '#ef4444';
  return (
    <div className="score-badge" style={{ borderColor: color, color }}>
      <span className="score-badge__value">{score}</span>
      <span className="score-badge__label">pts</span>
    </div>
  );
}

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function nextShowLabel(minutes) {
  if (minutes === null || minutes === undefined) return null;
  if (minutes <= 0) return 'Starting now';
  if (minutes < 60) return `in ${minutes} min`;
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return `in ${h}h${m > 0 ? ` ${m}m` : ''}`;
}

function getFutureShows(showtimes, filterMovie = null) {
  const now = new Date();
  return (showtimes || [])
    .filter((s) => {
      if (new Date(s.startTime) <= now || s.canceled || s.soldOut) return false;
      if (filterMovie) return s.movieId === filterMovie.movieId;
      return true;
    })
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
}

function capitalise(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

// ── Main Component ───────────────────────────────────────
export default function RecommendationPanel({
  recommendations,
  userContext,
  error,
  loading,
  comparisonSet,
  filterMovie,
  onToggleComparison,
  onOpenComparison,
  onShowtimeClick,
}) {
  if (loading) {
    return (
      <div className="rec-panel rec-panel--loading">
        <div className="spinner" />
        <p>Running KBS recommendation engine…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rec-panel rec-panel--error">
        <p>⚠ {error}</p>
        <p style={{ marginTop: 8, fontSize: 12, opacity: 0.7 }}>Make sure the backend is running on port 3001.</p>
      </div>
    );
  }

  if (!recommendations) {
    return (
      <div className="rec-panel rec-panel--empty">
        <div className="rec-panel__welcome">
          <div className="welcome-icon">🎬</div>
          <h3>AMC Movie Theater Outing Advisor</h3>
          <p>Set your location and preferences, then click <strong>Get Recommendations</strong>.</p>
          <ul className="welcome-features">
            <li>🗺 Interactive map with radius circle and color-coded markers</li>
            <li>🧠 Rule-based ranking with full explanation traces</li>
            <li>📊 Score breakdown by category</li>
            <li>🎬 Movie details panel (poster, cast, ratings)</li>
            <li>⚖️ Side-by-side theater comparison</li>
            <li>🎯 Filter results by movie title</li>
          </ul>
        </div>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return (
      <div className="rec-panel rec-panel--empty">
        <p>No theaters found in this area or matching this movie.</p>
        <p>Try a larger radius or clear the movie filter.</p>
      </div>
    );
  }

  const [expandedCards, setExpandedCards] = useState(new Set());

  // Collapse all cards when the movie filter changes
  useEffect(() => { setExpandedCards(new Set()); }, [filterMovie]);

  function toggleExpand(theaterId) {
    setExpandedCards((prev) => {
      const next = new Set(prev);
      next.has(theaterId) ? next.delete(theaterId) : next.add(theaterId);
      return next;
    });
  }

  const compareCount = comparisonSet?.size || 0;

  return (
    <div className="rec-panel">
      <div className="rec-panel__header">
        <div>
          <h3>Top Recommendations</h3>
          <span className="rec-count">{recommendations.length} theaters ranked</span>
        </div>
        {compareCount >= 2 && (
          <button className="btn btn--primary btn--sm compare-trigger" onClick={onOpenComparison}>
            ⚖️ Compare ({compareCount})
          </button>
        )}
      </div>

      {userContext && (
        <div className="context-summary">
          <span>👥 {capitalise(userContext.groupType)}</span>
          {userContext.prefFormat !== 'any' && <span>🎥 {userContext.prefFormat}</span>}
          {userContext.needsAccessibility && <span>♿ Accessible</span>}
          {userContext.timeWindowMinutes && <span>⏱ {userContext.timeWindowMinutes} min window</span>}
        </div>
      )}

      <div className="rec-list">
        {recommendations.map((rec) => {
          const inComparison = comparisonSet?.has(rec.theaterId);
          const isExpanded = expandedCards.has(rec.theaterId);
          const allShows = getFutureShows(rec.showtimes, filterMovie);
          const visibleShows = isExpanded ? allShows : allShows.slice(0, 3);
          const hiddenCount = allShows.length - 3;
          return (
            <div key={rec.theaterId} className={`rec-card ${inComparison ? 'rec-card--comparing' : ''}`}>
              <div className="rec-card__top">
                <div className="rec-card__rank">#{rec.rank}</div>
                <div className="rec-card__info">
                  <h4 className="rec-card__name">{rec.name}</h4>
                  <p className="rec-card__address">{rec.address}</p>
                  <div className="rec-card__meta">
                    {rec.distanceMiles != null && <span>📍 {rec.distanceMiles.toFixed(1)} mi</span>}
                    {rec.rating && <span>⭐ {rec.rating} ({(rec.reviewCount || 0).toLocaleString()})</span>}
                    {rec.nextShowtimeMinutes != null && (
                      <span className="next-show">🕐 {nextShowLabel(rec.nextShowtimeMinutes)}</span>
                    )}
                  </div>
                  {rec.amenities?.length > 0 && (
                    <div className="rec-card__amenities">
                      {rec.amenities.map((a) => (
                        <span key={a} className={`badge badge--${a.toLowerCase()}`}>{a}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="rec-card__actions">
                  <ScoreBadge score={rec.score} />
                  <button
                    className={`btn btn--toggle btn--sm compare-btn ${inComparison ? 'btn--active' : ''}`}
                    onClick={() => onToggleComparison(rec)}
                    title={inComparison ? 'Remove from comparison' : 'Add to comparison'}
                  >
                    {inComparison ? '✓ Compare' : '⊕ Compare'}
                  </button>
                </div>
              </div>

              {/* Score breakdown chart (feature 8) */}
              <ScoreBreakdown reasons={rec.reasons} />

              {/* Rule trace */}
              <RuleTrace reasons={rec.reasons} />

              {/* Clickable showtimes (feature 6) */}
              {allShows.length > 0 && (
                <div className="rec-card__showtimes">
                  <span className="showtimes-label">Showtimes:</span>
                  {visibleShows.map((s) => (
                    <button
                      key={s.showtimeId}
                      className={`showtime-chip showtime-chip--${s.format.toLowerCase()} showtime-chip--btn`}
                      title={`${s.movieTitle} · ${s.format} — click for details`}
                      onClick={() => onShowtimeClick(s, rec)}
                    >
                      {formatTime(s.startTime)}
                      {s.format !== 'Standard' && <sup>{s.format}</sup>}
                    </button>
                  ))}
                  {!isExpanded && hiddenCount > 0 && (
                    <button
                      className="more-shows more-shows--btn"
                      onClick={() => toggleExpand(rec.theaterId)}
                    >
                      +{hiddenCount} more
                    </button>
                  )}
                  {isExpanded && allShows.length > 3 && (
                    <button
                      className="more-shows more-shows--btn"
                      onClick={() => toggleExpand(rec.theaterId)}
                    >
                      Show less ▲
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
