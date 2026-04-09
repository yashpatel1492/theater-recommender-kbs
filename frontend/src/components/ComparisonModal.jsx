import React from 'react';

const AMENITY_LIST = ['IMAX', 'Dolby', 'Recliners', 'ReservedSeating', 'Parking'];

const CATEGORY_COLORS = {
  distance: '#3b82f6',
  quality: '#f5c518',
  showtime: '#22c55e',
  preference: '#a855f7',
  amenity: '#f97316',
  group: '#ec4899',
  accessibility: '#14b8a6',
  data_quality: '#ef4444',
};

function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function nextShow(showtimes) {
  const now = new Date();
  const future = (showtimes || [])
    .filter((s) => new Date(s.startTime) > now && !s.canceled && !s.soldOut)
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  return future[0] || null;
}

function ScoreBar({ score, maxScore }) {
  const pct = Math.max(0, Math.min(100, (score / maxScore) * 100));
  const color = score >= 70 ? '#22c55e' : score >= 45 ? '#eab308' : '#ef4444';
  return (
    <div className="cmp-score-bar">
      <div className="cmp-score-bar__fill" style={{ width: `${pct}%`, background: color }} />
      <span className="cmp-score-bar__label">{score} pts</span>
    </div>
  );
}

function MiniBreakdown({ reasons }) {
  const byCategory = {};
  (reasons || []).forEach((r) => {
    byCategory[r.category] = (byCategory[r.category] || 0) + r.scoreDelta;
  });
  const positive = Object.entries(byCategory).filter(([, v]) => v > 0);
  const total = positive.reduce((s, [, v]) => s + v, 0);
  if (!total) return null;
  return (
    <div className="cmp-mini-bar">
      {positive.map(([cat, val]) => (
        <div
          key={cat}
          className="cmp-mini-seg"
          style={{ width: `${(val / total) * 100}%`, background: CATEGORY_COLORS[cat] || '#666' }}
          title={`${cat}: +${val}`}
        />
      ))}
    </div>
  );
}

export default function ComparisonModal({ theaters, onClose }) {
  if (!theaters || theaters.length < 2) return null;

  const maxScore = Math.max(...theaters.map((t) => t.score));

  return (
    <div className="cmp-modal">
      <div className="cmp-modal__overlay" onClick={onClose} />
      <div className="cmp-modal__panel">
        <div className="cmp-modal__header">
          <h2>Theater Comparison</h2>
          <button className="drawer-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="cmp-table-wrap">
          <table className="cmp-table">
            <thead>
              <tr>
                <th className="cmp-row-header" />
                {theaters.map((t) => (
                  <th key={t.theaterId} className="cmp-col-header">
                    <span className="cmp-rank">#{t.rank}</span>
                    <span className="cmp-theater-name">{t.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* KBS Score */}
              <tr className="cmp-row cmp-row--highlight">
                <td className="cmp-row-label">KBS Score</td>
                {theaters.map((t) => (
                  <td key={t.theaterId} className="cmp-cell">
                    <ScoreBar score={t.score} maxScore={maxScore} />
                    <MiniBreakdown reasons={t.reasons} />
                  </td>
                ))}
              </tr>

              {/* Distance */}
              <tr className="cmp-row">
                <td className="cmp-row-label">📍 Distance</td>
                {theaters.map((t) => (
                  <td key={t.theaterId} className="cmp-cell cmp-cell--center">
                    {t.distanceMiles != null ? `${t.distanceMiles.toFixed(1)} mi` : '—'}
                  </td>
                ))}
              </tr>

              {/* Rating */}
              <tr className="cmp-row">
                <td className="cmp-row-label">⭐ Rating</td>
                {theaters.map((t) => (
                  <td key={t.theaterId} className="cmp-cell cmp-cell--center">
                    {t.rating ? (
                      <span>
                        {t.rating}
                        <span className="cmp-sub"> ({(t.reviewCount || 0).toLocaleString()})</span>
                      </span>
                    ) : '—'}
                  </td>
                ))}
              </tr>

              {/* Next showtime */}
              <tr className="cmp-row">
                <td className="cmp-row-label">🕐 Next Show</td>
                {theaters.map((t) => {
                  const ns = nextShow(t.showtimes);
                  return (
                    <td key={t.theaterId} className="cmp-cell cmp-cell--center">
                      {ns ? (
                        <span>
                          {formatTime(ns.startTime)}
                          <span className="cmp-sub"> {ns.movieTitle?.split(':')[0]}</span>
                        </span>
                      ) : 'No more today'}
                    </td>
                  );
                })}
              </tr>

              {/* Showtimes today */}
              <tr className="cmp-row">
                <td className="cmp-row-label">🎬 Shows Today</td>
                {theaters.map((t) => (
                  <td key={t.theaterId} className="cmp-cell cmp-cell--center">
                    {t.showtimeCountToday ?? '—'}
                  </td>
                ))}
              </tr>

              {/* Amenities */}
              {AMENITY_LIST.map((amenity) => (
                <tr key={amenity} className="cmp-row">
                  <td className="cmp-row-label">{amenity}</td>
                  {theaters.map((t) => (
                    <td key={t.theaterId} className="cmp-cell cmp-cell--center">
                      {(t.amenities || []).includes(amenity) ? (
                        <span className="cmp-check">✓</span>
                      ) : (
                        <span className="cmp-cross">✗</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}

              {/* Top KBS reasons */}
              <tr className="cmp-row cmp-row--reasons">
                <td className="cmp-row-label">Top Reasons</td>
                {theaters.map((t) => (
                  <td key={t.theaterId} className="cmp-cell">
                    {(t.reasons || []).slice(0, 3).map((r) => (
                      <div key={r.ruleId} className={`cmp-reason ${r.scoreDelta >= 0 ? 'cmp-reason--pos' : 'cmp-reason--neg'}`}>
                        <span className="cmp-reason__delta">
                          {r.scoreDelta > 0 ? '+' : ''}{r.scoreDelta}
                        </span>
                        <span className="cmp-reason__text">{r.reason}</span>
                      </div>
                    ))}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
