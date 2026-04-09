require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// Load API key from ../key.txt (sibling to backend/) or from env
function loadApiKey() {
  if (process.env.API_KEY) return process.env.API_KEY;
  try {
    const keyPath = path.resolve(__dirname, '..', 'key.txt');
    return fs.readFileSync(keyPath, 'utf8').trim();
  } catch {
    return null;
  }
}

const API_KEY = loadApiKey();
if (API_KEY) {
  process.env.API_KEY = API_KEY;
  console.log('✓ API key loaded');
} else {
  console.warn('⚠ No API key found — running with seeded dataset only');
}

const app = express();
app.use(cors());
app.use(express.json());

// Serve built frontend in production
const distPath = path.resolve(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
}

// API routes
app.use('/api/theaters', require('./routes/theaters'));
app.use('/api/theaters', require('./routes/showtimes'));
app.use('/api/recommend', require('./routes/recommend'));
app.use('/api/movies', require('./routes/movies'));

// Geocode proxy (keeps API key server-side)
const NOMINATIM_HEADERS = { 'User-Agent': 'MovieTheaterAdvisor/1.0 (CMSI627 course project)' };
const axios = require('axios');

// Resolve a single location (used when user selects a suggestion or submits)
app.get('/api/geocode', async (req, res) => {
  const { q } = req.query;
  if (!q) return res.status(400).json({ error: 'Missing query parameter q' });
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1&countrycodes=us`;
    const response = await axios.get(url, { headers: NOMINATIM_HEADERS });
    if (!response.data.length) return res.status(404).json({ error: 'Location not found' });
    const { lat, lon, display_name } = response.data[0];
    res.json({ lat: parseFloat(lat), lng: parseFloat(lon), displayName: display_name });
  } catch (err) {
    console.error('Geocode error:', err.message);
    res.status(500).json({ error: 'Geocoding failed' });
  }
});

// Autocomplete suggestions (up to 5 results) — called while user is typing
app.get('/api/geocode/suggest', async (req, res) => {
  const { q } = req.query;
  if (!q || q.trim().length < 2) return res.json({ suggestions: [] });
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5&countrycodes=us&addressdetails=1`;
    const response = await axios.get(url, { headers: NOMINATIM_HEADERS, timeout: 5000 });
    const suggestions = response.data.map((item) => {
      const a = item.address || {};
      const locality = a.city || a.town || a.village || a.hamlet || a.county || '';
      const shortName = [locality, a.state].filter(Boolean).join(', ')
        || item.display_name.split(',').slice(0, 2).join(',').trim();

      // Build a full human-readable label: road + suburb + city + state + postcode
      const parts = [
        a.house_number && a.road ? `${a.house_number} ${a.road}` : a.road,
        a.suburb || a.neighbourhood || a.quarter,
        locality,
        a.state,
        a.postcode,
      ].filter(Boolean);
      const fullLabel = parts.length > 1
        ? parts.join(', ')
        : item.display_name.split(',').slice(0, 4).join(',').trim();

      return {
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        displayName: item.display_name,
        shortName,
        fullLabel,
      };
    });
    res.json({ suggestions });
  } catch (err) {
    console.error('Geocode suggest error:', err.message);
    res.json({ suggestions: [] }); // silently return empty on error
  }
});

// Fallback: serve React app for non-API routes (production)
if (fs.existsSync(distPath)) {
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n🎬 Movie Theater Advisor API running on http://127.0.0.1:${PORT}`);
  console.log(`   GET  /api/theaters?lat=&lng=&radius=`);
  console.log(`   GET  /api/theaters/:id/showtimes`);
  console.log(`   POST /api/recommend`);
  console.log(`   GET  /api/geocode?q=\n`);
});
