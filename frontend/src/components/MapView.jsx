import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';

// Fix Leaflet default icon paths broken by bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

/** Create a colored circle marker icon showing the KBS score. */
function createScoreIcon(score, isSelected) {
  const color = score >= 70 ? '#22c55e' : score >= 45 ? '#eab308' : '#ef4444';
  const textColor = score >= 45 && score < 70 ? '#1a1a2e' : '#fff';
  const size = isSelected ? 42 : 36;
  const border = isSelected ? '3px solid #fff' : '2px solid rgba(0,0,0,0.4)';

  return L.divIcon({
    className: 'score-div-marker',
    html: `<div style="
      width:${size}px;height:${size}px;
      background:${color};
      border:${border};
      border-radius:50%;
      display:flex;align-items:center;justify-content:center;
      font-size:${size > 36 ? 13 : 11}px;
      font-weight:800;
      color:${textColor};
      box-shadow:0 3px 10px rgba(0,0,0,0.55);
      font-family:Inter,Arial,sans-serif;
      transition:all 0.2s;
    ">${score}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 6)],
  });
}

function FlyToLocation({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo(center, 12, { duration: 1.2 });
  }, [center, map]);
  return null;
}

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

export default function MapView({
  theaters,
  userLocation,
  selectedTheater,
  recommendations,
  radius,
  onSelectTheater,
}) {
  const defaultCenter = userLocation
    ? [userLocation.lat, userLocation.lng]
    : [33.9693, -118.4168];

  // Build recommendation lookup: theaterId → rec object
  const recMap = {};
  (recommendations || []).forEach((r) => { recMap[r.theaterId] = r; });

  return (
    <MapContainer center={defaultCenter} zoom={12} className="map-container" scrollWheelZoom>
      {userLocation && <FlyToLocation center={[userLocation.lat, userLocation.lng]} />}

      {/* Dark CartoDB tiles */}
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        subdomains="abcd"
        maxZoom={20}
      />

      {/* Search radius circle */}
      {userLocation && radius > 0 && (
        <Circle
          center={[userLocation.lat, userLocation.lng]}
          radius={radius * 1609.34}
          pathOptions={{
            color: '#3b82f6',
            fillColor: '#3b82f6',
            fillOpacity: 0.05,
            weight: 1.5,
            dashArray: '6 4',
          }}
        />
      )}

      {/* User location dot */}
      {userLocation && (
        <CircleMarker
          center={[userLocation.lat, userLocation.lng]}
          radius={10}
          pathOptions={{ color: '#e50914', fillColor: '#e50914', fillOpacity: 0.9, weight: 2 }}
        >
          <Popup>
            <div className="popup"><strong>📍 Your Location</strong></div>
          </Popup>
        </CircleMarker>
      )}

      {/* Theater markers */}
      {(theaters || []).map((t) => {
        const rec = recMap[t.theaterId];
        const isSelected = selectedTheater?.theaterId === t.theaterId;
        const icon = rec
          ? createScoreIcon(rec.score, isSelected)
          : undefined; // default marker for unscored theaters

        const ns = rec
          ? (rec.showtimes || [])
              .filter((s) => new Date(s.startTime) > new Date() && !s.canceled)
              .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))[0]
          : null;

        return (
          <Marker
            key={t.theaterId}
            position={[t.lat, t.lng]}
            icon={icon}
            eventHandlers={{ click: () => onSelectTheater(t) }}
          >
            <Popup>
              <div className="popup">
                <strong>{t.name}</strong>
                <p>{t.address}</p>
                {t.distanceMiles != null && <p>📍 {t.distanceMiles.toFixed(1)} mi away</p>}
                {t.rating && (
                  <p>⭐ {t.rating} ({(t.reviewCount || 0).toLocaleString()} reviews)</p>
                )}
                {t.amenities?.length > 0 && (
                  <div className="amenity-tags">
                    {t.amenities.map((a) => (
                      <span key={a} className="badge">{a}</span>
                    ))}
                  </div>
                )}
                {rec && <p className="popup-score">KBS Score: <strong>{rec.score}</strong></p>}
                {ns && <p className="popup-next">Next: {formatTime(ns.startTime)} — {ns.movieTitle?.split(':')[0]}</p>}
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
