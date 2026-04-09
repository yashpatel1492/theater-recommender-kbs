import React, { useState, useRef, useEffect, useCallback } from 'react';

const DEFAULT_LOCATION = { lat: 33.9693, lng: -118.4168, label: 'LMU / Westchester' };

const GROUP_TYPES = [
  { value: 'solo', label: 'Solo' },
  { value: 'couple', label: 'Date Night' },
  { value: 'family', label: 'Family' },
  { value: 'friends', label: 'Friends' },
];

const FORMATS = [
  { value: 'any', label: 'Any Format' },
  { value: 'IMAX', label: 'IMAX' },
  { value: 'Dolby', label: 'Dolby Cinema' },
  { value: 'Standard', label: 'Standard' },
];

const TIME_WINDOWS = [
  { value: '', label: 'Anytime Today' },
  { value: '30', label: 'Within 30 min' },
  { value: '60', label: 'Within 1 hour' },
  { value: '120', label: 'Within 2 hours' },
  { value: '180', label: 'Within 3 hours' },
];

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// GPS button states
const GPS_IDLE    = 'idle';
const GPS_LOADING = 'loading';
const GPS_OK      = 'ok';
const GPS_ERROR   = 'error';

export default function PreferenceForm({ onSearch, loading }) {
  const [locationText, setLocationText]       = useState('');
  const [resolvedLocation, setResolvedLocation] = useState(DEFAULT_LOCATION);
  const [locationLabel, setLocationLabel]     = useState(DEFAULT_LOCATION.label);
  const [gpsState, setGpsState]               = useState(GPS_IDLE);
  const [gpsError, setGpsError]               = useState('');

  // Autocomplete
  const [suggestions, setSuggestions]         = useState([]);
  const [suggestLoading, setSuggestLoading]   = useState(false);
  const [activeIdx, setActiveIdx]             = useState(-1);
  const [dropdownOpen, setDropdownOpen]       = useState(false);

  const [selectedDate, setSelectedDate]       = useState(todayStr());
  const [radius, setRadius]                   = useState(5);
  const [groupType, setGroupType]             = useState('solo');
  const [prefFormat, setPrefFormat]           = useState('any');
  const [needsAccessibility, setNeedsAccessibility] = useState(false);
  const [timeWindow, setTimeWindow]           = useState('');

  const debounceRef  = useRef(null);
  const inputRef     = useRef(null);
  const dropdownRef  = useRef(null);

  // ── Close dropdown when clicking outside ───────────────
  useEffect(() => {
    function handleClick(e) {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target) &&
        inputRef.current && !inputRef.current.contains(e.target)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // ── Debounced suggestion fetch ─────────────────────────
  const fetchSuggestions = useCallback((query) => {
    clearTimeout(debounceRef.current);
    if (!query || query.trim().length < 2) {
      setSuggestions([]);
      setDropdownOpen(false);
      return;
    }
    setSuggestLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode/suggest?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setSuggestions(data.suggestions || []);
        setDropdownOpen((data.suggestions || []).length > 0);
        setActiveIdx(-1);
      } catch {
        setSuggestions([]);
        setDropdownOpen(false);
      } finally {
        setSuggestLoading(false);
      }
    }, 300);
  }, []);

  function handleInputChange(e) {
    const val = e.target.value;
    setLocationText(val);
    fetchSuggestions(val);
    // Reset GPS success badge if user types a new address
    if (gpsState === GPS_OK) setGpsState(GPS_IDLE);
  }

  // ── Select a suggestion from dropdown ──────────────────
  function selectSuggestion(suggestion) {
    const label = suggestion.fullLabel || suggestion.shortName || suggestion.displayName;
    setResolvedLocation({ lat: suggestion.lat, lng: suggestion.lng });
    setLocationLabel(label);
    setLocationText(label);
    setSuggestions([]);
    setDropdownOpen(false);
    setActiveIdx(-1);
    setGpsState(GPS_IDLE);
    inputRef.current?.blur();
  }

  // ── Keyboard navigation in dropdown ────────────────────
  function handleKeyDown(e) {
    if (!dropdownOpen || suggestions.length === 0) {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleManualSearch();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx >= 0) {
        selectSuggestion(suggestions[activeIdx]);
      } else {
        handleManualSearch();
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
      setActiveIdx(-1);
    }
  }

  // ── Manual search (Search button / Enter with no dropdown) ──
  async function handleManualSearch() {
    if (!locationText.trim()) return;
    setSuggestLoading(true);
    setDropdownOpen(false);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(locationText)}`);
      if (!res.ok) throw new Error('Not found');
      const data = await res.json();
      setResolvedLocation({ lat: data.lat, lng: data.lng });
      const label = data.displayName.split(',').slice(0, 3).join(', ');
      setLocationLabel(label);
      setLocationText(label);
      setGpsState(GPS_IDLE);
    } catch {
      setGpsError('Location not found. Try a different address or ZIP code.');
      setGpsState(GPS_ERROR);
    } finally {
      setSuggestLoading(false);
    }
  }

  // ── GPS ────────────────────────────────────────────────
  function handleGeolocate() {
    if (!navigator.geolocation) {
      setGpsState(GPS_ERROR);
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    setGpsState(GPS_LOADING);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setResolvedLocation(loc);
        setLocationLabel(`${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`);
        setLocationText('');
        setSuggestions([]);
        setDropdownOpen(false);
        setGpsState(GPS_OK);
      },
      (err) => {
        setGpsState(GPS_ERROR);
        setGpsError(
          err.code === 1
            ? 'Location access denied. Enable it in browser settings or enter an address below.'
            : `Could not get location: ${err.message}`
        );
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }

  // ── Submit ─────────────────────────────────────────────
  function handleSubmit(e) {
    e.preventDefault();
    onSearch({
      location: resolvedLocation,
      radius,
      groupType,
      prefFormat,
      needsAccessibility,
      timeWindowMinutes: timeWindow ? parseInt(timeWindow, 10) : null,
      targetDate: selectedDate,
    });
  }

  const gpsLabel = {
    [GPS_IDLE]:    '📍 Use My Location',
    [GPS_LOADING]: '⏳ Detecting…',
    [GPS_OK]:      '✅ Location Detected',
    [GPS_ERROR]:   '📍 Use My Location',
  }[gpsState];

  return (
    <form className="pref-form" onSubmit={handleSubmit}>
      <h2 className="pref-form__title">
        <span className="icon">🎬</span> Find My Theater
      </h2>

      {/* ── Location ─────────────────────────────────── */}
      <div className="form-section">
        <label className="form-label">Location</label>

        {/* GPS button */}
        <button
          type="button"
          className={`btn btn--full gps-btn gps-btn--${gpsState}`}
          onClick={handleGeolocate}
          disabled={gpsState === GPS_LOADING}
        >
          {gpsLabel}
        </button>

        {/* GPS success label */}
        {gpsState === GPS_OK && (
          <p className="location-status location-status--ok">
            Using your GPS location
          </p>
        )}

        {/* GPS error */}
        {gpsState === GPS_ERROR && gpsError && (
          <p className="location-status location-status--error">{gpsError}</p>
        )}

        <div className="or-row">
          <span className="or-line" />
          <span className="or-text">or enter address / ZIP</span>
          <span className="or-line" />
        </div>

        {/* Address input + autocomplete dropdown */}
        <div className="location-autocomplete">
          <div className="location-input-row">
            <input
              ref={inputRef}
              type="text"
              className="input"
              placeholder="e.g. 90045 or Culver City, CA"
              value={locationText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onFocus={() => suggestions.length > 0 && setDropdownOpen(true)}
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={handleManualSearch}
              disabled={suggestLoading || !locationText.trim()}
            >
              {suggestLoading ? '…' : 'Search'}
            </button>
          </div>

          {/* Suggestions dropdown */}
          {dropdownOpen && suggestions.length > 0 && (
            <ul className="suggest-dropdown" ref={dropdownRef} role="listbox">
              {suggestions.map((s, i) => (
                <li
                  key={i}
                  role="option"
                  aria-selected={i === activeIdx}
                  className={`suggest-item ${i === activeIdx ? 'suggest-item--active' : ''}`}
                  onMouseDown={(e) => { e.preventDefault(); selectSuggestion(s); }}
                  onMouseEnter={() => setActiveIdx(i)}
                >
                  <span className="suggest-item__main">{s.fullLabel || s.shortName}</span>
                  <span className="suggest-item__sub">{s.displayName}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Current resolved location */}
        {gpsState !== GPS_OK && gpsState !== GPS_ERROR && (
          <p className="location-status">
            {locationLabel === DEFAULT_LOCATION.label
              ? `Default: ${DEFAULT_LOCATION.label}`
              : `📍 ${locationLabel}`}
          </p>
        )}
      </div>

      {/* ── Date ────────────────────────────────────────── */}
      <div className="form-section">
        <label className="form-label">Date</label>
        <div className="date-row">
          <input
            type="date"
            className="input date-input"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          {selectedDate !== todayStr() && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => setSelectedDate(todayStr())}
            >
              Today
            </button>
          )}
        </div>
        {selectedDate !== todayStr() && (
          <p className="date-notice">
            📅 Showing showtimes for{' '}
            {new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
              weekday: 'long', month: 'long', day: 'numeric',
            })}
          </p>
        )}
      </div>

      {/* ── Radius ──────────────────────────────────────── */}
      <div className="form-section form-section--inline">
        <label className="form-label">Radius: <strong>{radius} mi</strong></label>
        <input
          type="range" min={1} max={25} step={1}
          value={radius}
          onChange={(e) => setRadius(Number(e.target.value))}
          className="slider"
        />
      </div>

      {/* ── Group type ──────────────────────────────────── */}
      <div className="form-section">
        <label className="form-label">Who's going?</label>
        <div className="btn-group">
          {GROUP_TYPES.map((g) => (
            <button
              key={g.value}
              type="button"
              className={`btn btn--toggle ${groupType === g.value ? 'btn--active' : ''}`}
              onClick={() => setGroupType(g.value)}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Format ──────────────────────────────────────── */}
      <div className="form-section">
        <label className="form-label">Preferred Format</label>
        <div className="btn-group">
          {FORMATS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`btn btn--toggle ${prefFormat === f.value ? 'btn--active' : ''}`}
              onClick={() => setPrefFormat(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Time window ─────────────────────────────────── */}
      <div className="form-section">
        <label className="form-label">Show must start</label>
        <select
          className="select"
          value={timeWindow}
          onChange={(e) => setTimeWindow(e.target.value)}
        >
          {TIME_WINDOWS.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      {/* ── Accessibility ───────────────────────────────── */}
      <div className="form-section form-section--checkbox">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={needsAccessibility}
            onChange={(e) => setNeedsAccessibility(e.target.checked)}
          />
          <span>Accessibility seating needed</span>
        </label>
      </div>

      <button type="submit" className="btn btn--primary btn--full" disabled={loading}>
        {loading ? 'Finding theaters…' : '🔍 Get Recommendations'}
      </button>
    </form>
  );
}
