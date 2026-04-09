import React, { useState, useCallback, useMemo, useRef } from 'react';
import MapView from './components/MapView';
import TheaterList from './components/TheaterList';
import PreferenceForm from './components/PreferenceForm';
import RecommendationPanel from './components/RecommendationPanel';
import MovieDrawer from './components/MovieDrawer';
import ComparisonModal from './components/ComparisonModal';
import MovieFilter from './components/MovieFilter';
import { getTheaters, getShowtimes, getRecommendations } from './api';

export default function App() {
  // ── Core data state ────────────────────────────────────
  const [userLocation, setUserLocation] = useState(null);
  const [radius, setRadius] = useState(5);
  const [theaters, setTheaters] = useState([]);
  const [recommendations, setRecommendations] = useState(null);
  const [userContext, setUserContext] = useState(null);
  const [showtimesMap, setShowtimesMap] = useState({});
  const [selectedTheater, setSelectedTheater] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('recommendations');
  const [activeDate, setActiveDate] = useState(null);

  // ── Feature 6: Movie drawer ────────────────────────────
  const [movieDrawer, setMovieDrawer] = useState({ open: false, showtime: null, theater: null });

  // ── Feature 7: Comparison ──────────────────────────────
  const [comparisonSet, setComparisonSet] = useState(new Set());
  const [showComparison, setShowComparison] = useState(false);

  // ── Feature 11: Movie filter ───────────────────────────
  const [filterMovie, setFilterMovie] = useState(null);

  // ── Search generation counter — ignores stale responses ─
  const searchGenRef = useRef(0);

  // ── Derived: unique movies from all showtimes ──────────
  const availableMovies = useMemo(() => {
    const map = {};
    (recommendations || []).forEach((rec) => {
      (rec.showtimes || []).forEach((s) => {
        if (!map[s.movieId]) {
          map[s.movieId] = {
            movieId: s.movieId,
            movieTitle: s.movieTitle,
            movieMpaaRating: s.movieMpaaRating,
            movieGenre: s.movieGenre,
          };
        }
      });
    });
    return Object.values(map).sort((a, b) => a.movieTitle.localeCompare(b.movieTitle));
  }, [recommendations]);

  // ── Derived: filtered theaters / recommendations ────────
  const filteredRecommendations = useMemo(() => {
    if (!filterMovie || !recommendations) return recommendations;
    return recommendations.filter((r) =>
      (r.showtimes || []).some((s) => s.movieId === filterMovie.movieId)
    );
  }, [recommendations, filterMovie]);

  const filteredTheaters = useMemo(() => {
    if (!filterMovie) return theaters;
    // Use filteredRecommendations as source of truth so map and list always match.
    // Rec objects carry lat/lng, but we pull from theaters to preserve any extra
    // fields (e.g. distanceMiles set by the theaters route).
    const matchedIds = new Set((filteredRecommendations || []).map((r) => r.theaterId));
    return theaters.filter((t) => matchedIds.has(t.theaterId));
  }, [theaters, filterMovie, filteredRecommendations]);

  // ── Comparison data (full rec objects for selected set) ─
  const comparisonTheaters = useMemo(() => {
    if (!recommendations || comparisonSet.size < 2) return [];
    return recommendations.filter((r) => comparisonSet.has(r.theaterId));
  }, [recommendations, comparisonSet]);

  // ── Handlers ────────────────────────────────────────────
  const handleSearch = useCallback(async (preferences) => {
    const { location, radius: r, groupType, prefFormat, needsAccessibility, timeWindowMinutes, targetDate } = preferences;

    // Increment generation so any in-flight response from a previous search is discarded
    const gen = ++searchGenRef.current;

    setLoading(true);
    setError(null);
    setTheaters([]);
    setRecommendations(null);
    setShowtimesMap({});
    setSelectedTheater(null);
    setComparisonSet(new Set());
    setShowComparison(false);
    setFilterMovie(null);
    setMovieDrawer({ open: false, showtime: null, theater: null });
    setRadius(r);
    setUserLocation(location);
    setActiveDate(targetDate);

    try {
      const [theaterData, recData] = await Promise.all([
        getTheaters(location.lat, location.lng, r),
        getRecommendations(location, { radius: r, groupType, prefFormat, needsAccessibility, timeWindowMinutes, targetDate }),
      ]);

      // Discard if a newer search has already started
      if (gen !== searchGenRef.current) return;

      setTheaters(theaterData.theaters || []);
      setRecommendations(recData.recommendations || []);
      setUserContext(recData.userContext);

      // Pre-populate showtime map from rec data
      const stMap = {};
      (recData.recommendations || []).forEach((rec) => {
        if (rec.showtimes?.length) stMap[rec.theaterId] = rec.showtimes;
      });
      setShowtimesMap(stMap);
      setActiveTab('recommendations');
    } catch (err) {
      if (gen !== searchGenRef.current) return;
      setError(err.message || 'Something went wrong. Is the backend running on port 3001?');
    } finally {
      if (gen === searchGenRef.current) setLoading(false);
    }
  }, []);

  const handleSelectTheater = useCallback((theater) => {
    setSelectedTheater((prev) => prev?.theaterId === theater.theaterId ? null : theater);
  }, []);

  const activeDateRef = useRef(activeDate);
  activeDateRef.current = activeDate;

  const handleLoadShowtimes = useCallback(async (theaterId) => {
    // Use functional updater to read current showtimesMap without capturing it
    setShowtimesMap((prev) => {
      if (prev[theaterId]) return prev; // already loaded — no-op
      // Kick off the fetch outside the updater
      getShowtimes(theaterId, activeDateRef.current)
        .then((data) => setShowtimesMap((p) => ({ ...p, [theaterId]: data.showtimes })))
        .catch((err) => console.error('Failed to load showtimes:', err));
      return prev;
    });
  }, []);

  // Feature 6
  const handleShowtimeClick = useCallback((showtime, theater) => {
    setMovieDrawer({ open: true, showtime, theater });
  }, []);

  // Feature 7
  const handleToggleComparison = useCallback((rec) => {
    setComparisonSet((prev) => {
      const next = new Set(prev);
      if (next.has(rec.theaterId)) {
        next.delete(rec.theaterId);
      } else if (next.size < 3) {
        next.add(rec.theaterId);
      } else {
        // Could show a toast here; for now silently ignore
        return prev;
      }
      return next;
    });
  }, []);

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <div className="app-header__brand">
          <span className="brand-icon">🎬</span>
          <div>
            <h1 className="app-header__title">AMC Theater Advisor</h1>
            <p className="app-header__subtitle">Knowledge-Based Recommendations · CMSI 627</p>
          </div>
        </div>
        <div className="app-header__tagline">
          {activeDate && activeDate !== new Date().toISOString().slice(0, 10)
            ? `📅 ${new Date(activeDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`
            : 'Rule-based · Explainable · LA Area'}
        </div>
      </header>

      <div className="app-body">
        {/* Sidebar */}
        <aside className="sidebar">
          <PreferenceForm onSearch={handleSearch} loading={loading} />

          {theaters.length > 0 && (
            <>
              {/* Tab bar */}
              <div className="tab-bar">
                <button
                  className={`tab ${activeTab === 'theaters' ? 'tab--active' : ''}`}
                  onClick={() => setActiveTab('theaters')}
                >
                  Theaters ({filteredTheaters.length})
                </button>
                <button
                  className={`tab ${activeTab === 'recommendations' ? 'tab--active' : ''}`}
                  onClick={() => setActiveTab('recommendations')}
                >
                  Rankings {filteredRecommendations ? `(${filteredRecommendations.length})` : ''}
                </button>
              </div>

              {/* Feature 11: Movie filter */}
              <MovieFilter
                movies={availableMovies}
                selectedMovie={filterMovie}
                onSelect={(m) => { setFilterMovie(m); setSelectedTheater(null); }}
              />
            </>
          )}

          {/* Theater list tab */}
          {activeTab === 'theaters' && theaters.length > 0 && (
            <TheaterList
              theaters={filteredTheaters}
              selectedTheater={selectedTheater}
              recommendations={filteredRecommendations}
              showtimesMap={showtimesMap}
              comparisonSet={comparisonSet}
              filterMovie={filterMovie}
              onSelectTheater={handleSelectTheater}
              onLoadShowtimes={handleLoadShowtimes}
              onToggleComparison={handleToggleComparison}
              onShowtimeClick={handleShowtimeClick}
            />
          )}

          {/* Recommendations tab */}
          {(activeTab === 'recommendations' || theaters.length === 0) && (
            <RecommendationPanel
              recommendations={filteredRecommendations}
              userContext={userContext}
              error={error}
              loading={loading}
              comparisonSet={comparisonSet}
              filterMovie={filterMovie}
              onToggleComparison={handleToggleComparison}
              onOpenComparison={() => setShowComparison(true)}
              onShowtimeClick={handleShowtimeClick}
            />
          )}
        </aside>

        {/* Map */}
        <main className="map-area">
          <MapView
            theaters={filteredTheaters}
            userLocation={userLocation}
            selectedTheater={selectedTheater}
            recommendations={filteredRecommendations}
            radius={radius}
            onSelectTheater={handleSelectTheater}
          />
        </main>
      </div>

      {/* Feature 6: Movie detail drawer */}
      {movieDrawer.open && (
        <MovieDrawer
          showtime={movieDrawer.showtime}
          theater={movieDrawer.theater}
          onClose={() => setMovieDrawer({ open: false, showtime: null, theater: null })}
        />
      )}

      {/* Feature 7: Comparison modal */}
      {showComparison && comparisonTheaters.length >= 2 && (
        <ComparisonModal
          theaters={comparisonTheaters}
          onClose={() => setShowComparison(false)}
        />
      )}
    </div>
  );
}
