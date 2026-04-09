# AMC Movie Theater Outing Advisor

**CMSI 627 — Knowledge-Based Systems | Loyola Marymount University**
**Team:** Yash Patel · Divykumar Patel · Kevin Perez

---

## Overview

The AMC Movie Theater Outing Advisor is a **Knowledge-Based System (KBS)** that recommends nearby AMC theaters based on a user's location, group type, preferred format, accessibility needs, and time constraints.

Every recommendation is produced by **17 explicit production rules** running through a **CLIPS forward-chaining inference engine**. The system returns a ranked list of theaters with a full **explanation trace** — every rule that fired, the points it contributed, and the category it belongs to — so users always know *why* a theater was ranked where it was.

---

## Key Features

- **CLIPS Expert System** — all scoring, aggregation, and ranking performed inside CLIPS using `defrule`, `deftemplate`, and `deffunction`
- **Interactive Map** — Leaflet map with radius circle and score-colored markers (green / yellow / red)
- **Full Explanation Traces** — expandable "Why this recommendation?" drawer on every theater card
- **Score Breakdown Chart** — stacked bar showing points by category (distance, quality, showtime, amenity, group, accessibility)
- **Movie Details Panel** — click any showtime to see poster, cast, IMDb / Rotten Tomatoes / Metacritic ratings, and plot synopsis
- **Side-by-Side Comparison** — compare up to 3 theaters in a detailed table
- **Movie Filter** — filter the map and list to theaters showing a specific movie
- **Address Autocomplete** — Nominatim-powered suggestions as you type
- **GPS Location** — one-click browser geolocation
- **Date Picker** — browse recommendations for any date

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Leaflet / react-leaflet |
| Backend | Node.js 18+, Express 4 |
| **Inference Engine** | **CLIPS 6.4 via clipspy (Python)** |
| Geocoding | Nominatim / OpenStreetMap (server-side proxy) |
| Movie Metadata | OMDB API (primary) · TMDB API (fallback) |
| Data | Seeded dataset — 10 real LA-area AMC theaters |

---

## Prerequisites

### Required
- **Node.js 18+** — [nodejs.org](https://nodejs.org)
- **Anaconda Python** with `clipspy`:

```powershell
# Check if clipspy is installed
C:\Users\<you>\anaconda3\python.exe -c "import clips; print(clips.__version__)"

# Install if missing
C:\Users\<you>\anaconda3\python.exe -m pip install clipspy
```

> After installing, open `backend/kbs/clipsEngine.js` and update the `PYTHON_BIN` constant to your Anaconda Python path if it is different.

### Optional API Keys
Both keys are free and the app works without them (falls back to seeded data):
- **OMDB** — movie posters, ratings, cast — [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx)
- **TMDB** — live "Now Playing" movie list — [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api)

---

## Setup & Running

### 1. Configure API keys (optional)

```bash
cd backend
cp .env.example .env
# Open .env and paste your OMDB_API_KEY and/or TMDB_API_KEY
```

Or place a `key.txt` file in the project root — it is read automatically at startup.

### 2. Start the backend

```bash
cd backend
npm install
npm run dev
# API server starts at http://127.0.0.1:3001
```

### 3. Start the frontend (new terminal)

```bash
cd frontend
npm install
npm run dev
# App opens at http://localhost:5173
```

Both terminals must stay open. Open **http://localhost:5173** in your browser.

### 4. Verify CLIPS is working

In PowerShell:
```powershell
echo '[]' | & 'C:\Users\<you>\anaconda3\python.exe' 'backend\clips\clips_bridge.py' 'backend\clips\knowledge_base.clp'
# Expected output: []
```

Click **Get Recommendations** — no errors in the backend terminal confirms CLIPS fired successfully.

---

## How the CLIPS Engine Works

```
User clicks "Get Recommendations"
         │
         ▼
POST /api/recommend
  buildFacts()  ←  one flat facts object per nearby theater
         │
         ▼
clipsEngine.js  →  spawns Python child process
         │
         ▼
clips_bridge.py:
  env = clips.Environment()
  env.load("knowledge_base.clp")       ← 17 defrules loaded
  env.assert_string("(theater-facts...)") ← one per theater
  env.run()                            ← CLIPS forward chaining fires rules
  env.eval("(aggregate-scores)")       ← CLIPS sums score-contribution facts
  env.eval("(assign-ranks)")           ← CLIPS assigns rank numbers
  read theater-rank + score-total + score-contribution facts
  return ranked JSON
         │
         ▼
Frontend shows ranked theaters with scores + explanation traces
```

### CLIPS Working Memory After Inference

| Fact Template | Purpose | Asserted by |
|---|---|---|
| `theater-facts` | Input — one per candidate theater | Python bridge |
| `score-contribution` | One per rule that fires | CLIPS `defrule` |
| `discarded` | Theaters eliminated by hard constraints | CLIPS `defrule` (salience 100) |
| `score-total` | Sum of all contributions per theater | CLIPS `aggregate-scores` deffunction |
| `theater-rank` | Final 1-based rank per theater | CLIPS `assign-ranks` deffunction |

### The 17 Rules  (`backend/clips/knowledge_base.clp`)

| Category | Rule | Points |
|---|---|---|
| Constraint | AMC chain only | discard |
| Distance | Very close (< 2 mi) | +30 |
| Distance | Within range (2–5 mi) | +15 |
| Distance | Far penalty (≥ 4.5 mi) | −5 |
| Quality | High rating ≥ 4.3 with 200+ reviews | +25 |
| Quality | Good rating 4.0–4.29 | +15 |
| Quality | Few reviews (< 50) penalty | −10 |
| Showtime | Show within 30 min | +20 |
| Showtime | Show within 31–90 min | +12 |
| Showtime | 8+ showtimes today | +10 |
| Showtime | Fewer than 3 showtimes penalty | −8 |
| Showtime | No showtime data penalty | −12 |
| Preference | User's format available | +15 |
| Preference | Show within time window | +12 |
| Amenity | IMAX available | +8 |
| Amenity | Dolby Cinema available | +6 |
| Amenity | Recliners available | +5 |
| Group | Family — PG/G show before 8 PM | +15 |
| Group | Date night — evening show available | +10 |
| Group | Date night — IMAX available | +8 |
| Group | Friends — 5+ showtime options | +8 |
| Accessibility | Reserved seating available | +20 |

**To add or modify a rule:** edit `backend/clips/knowledge_base.clp` only — no other files need to change.

---

## Project Structure

```
movieproject/
├── backend/
│   ├── server.js                      # Express server, port 3001 (binds 127.0.0.1)
│   ├── .env.example                   # API key template
│   ├── routes/
│   │   ├── recommend.js               # KBS pipeline orchestration
│   │   ├── theaters.js                # Theater list filtered by radius
│   │   ├── showtimes.js               # Showtimes for one theater (?date= supported)
│   │   └── movies.js                  # OMDB proxy + TMDB/seeded fallback
│   ├── kbs/
│   │   ├── factBuilder.js             # Converts theater+showtimes → flat facts object
│   │   ├── clipsEngine.js             # Node.js → Python bridge (spawn + JSON I/O)
│   │   ├── ruleEngine.js              # Legacy JS engine (kept for reference)
│   │   └── rules.json                 # Legacy rules (kept for reference)
│   ├── clips/
│   │   ├── knowledge_base.clp         # ← EDIT THIS to change rules
│   │   └── clips_bridge.py            # clipspy script: assert facts → run → read results
│   ├── data/snapshot.js               # 10 LA-area AMC theaters + showtime generator
│   ├── services/movieService.js       # TMDB "Now Playing" with 12h cache
│   ├── adapters/                      # Normalize raw data to canonical schema
│   ├── utils/geo.js                   # Haversine distance + radius filter
│   └── cache/cache.js                 # TTL in-memory cache (singleton)
└── frontend/
    ├── index.html
    ├── vite.config.js                 # Proxies /api → http://127.0.0.1:3001
    └── src/
        ├── App.jsx                    # All state management; coordinates components
        ├── api.js                     # Fetch helpers
        └── components/
            ├── PreferenceForm.jsx     # Location (GPS + autocomplete), date, radius, group, format
            ├── MapView.jsx            # Leaflet map, score-colored markers, radius circle
            ├── RecommendationPanel.jsx# Ranked cards, score breakdown chart, rule trace drawer
            ├── TheaterList.jsx        # Theater list synced with map
            ├── MovieDrawer.jsx        # Slide-in movie details (poster, ratings, cast)
            ├── ComparisonModal.jsx    # Side-by-side comparison table (up to 3 theaters)
            └── MovieFilter.jsx        # Filter by movie title (pill row)
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/recommend` | Run CLIPS engine, return ranked theaters |
| `GET` | `/api/theaters` | Theaters within radius (`?lat=&lng=&radius=`) |
| `GET` | `/api/theaters/:id/showtimes` | Showtimes for one theater (`?date=YYYY-MM-DD`) |
| `GET` | `/api/movies/search` | Movie details (`?title=`) via OMDB + TMDB |
| `GET` | `/api/geocode` | Resolve address to lat/lng (`?q=`) |
| `GET` | `/api/geocode/suggest` | Autocomplete suggestions (`?q=`) |

---

## Documentation

| File | Description |
|---|---|
| `TECHNICAL_DOCUMENT.md` | Full technical specification — architecture, KBS pipeline, all schemas, API reference |
| `BEFORE_VS_AFTER_CLIPS.md` | Three-version comparison: pure JS → CLIPS initial → CLIPS 2.0 (full reasoning in CLIPS) |
| `CLAUDE.md` | Developer guidance for AI coding tools |

---

## Default Location

LMU / Westchester — `lat: 33.9693, lng: -118.4168` — used when no location is provided.
