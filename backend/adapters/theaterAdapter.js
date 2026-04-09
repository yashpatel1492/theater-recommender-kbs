/**
 * Theater adapter — normalizes raw theater objects (from the snapshot or an
 * external API) into the canonical internal schema used by the KBS.
 */

function normalize(raw) {
  return {
    theaterId: raw.theaterId || raw.id || String(raw.place_id || ''),
    name: raw.name || 'Unknown Theater',
    chain: raw.chain || 'AMC',
    address: raw.address || raw.formatted_address || '',
    lat: parseFloat(raw.lat || raw.geometry?.location?.lat || 0),
    lng: parseFloat(raw.lng || raw.geometry?.location?.lng || 0),
    distanceMiles: typeof raw.distanceMiles === 'number' ? raw.distanceMiles : null,
    rating: typeof raw.rating === 'number' ? raw.rating : null,
    reviewCount: typeof raw.reviewCount === 'number' ? raw.reviewCount
      : typeof raw.user_ratings_total === 'number' ? raw.user_ratings_total
      : null,
    amenities: Array.isArray(raw.amenities) ? raw.amenities : [],
    formats: Array.isArray(raw.formats) ? raw.formats : ['Standard'],
    phone: raw.phone || raw.formatted_phone_number || null,
    website: raw.website || null,
  };
}

module.exports = { normalize };
