# Love, asa ta kaon? — Less searching, more eating.

A free, no-account food discovery map. Real restaurants, cafés, fast-food, bakeries, milk tea and dessert
shops from OpenStreetMap, with adjustable search boundaries, detailed place info and on-map directions.

## Run locally

1. Install Node.js 20.19 or newer (LTS).
2. Extract this folder and open a terminal in it.
3. `npm install`
4. `npm run dev` and open the printed URL (http://127.0.0.1:5173).

Production build: `npm run build` (output in `dist/`), preview it with `npm run preview`.

Quality checks (also run in CI on every push and pull request):

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint (React hooks rules) |
| `npm test` | Vitest unit tests for geometry, place parsing/filtering, caching, mirror fallback and opening hours |
| `npm run test:e2e` | Optional Playwright browser test (see the end of this file) |

No API keys, accounts, databases or paid services are needed.

## Stack

React + Vite, JavaScript, Leaflet (+ markercluster), OpenStreetMap tiles, Overpass API (places), Nominatim (location search),
OSRM (routes), the `opening_hours` parser, browser Geolocation API.

## What it does

**Search boundary** (header, below the category chips)
- **Radius** mode: 1 / 3 / 5 / 10 / 20 km. A dashed circle with the true radius (in metres) is drawn around the selected location and updates when you change it. Only places inside the circle are listed and pinned.
- **Area** mode: draw a rectangle (click/tap two opposite corners, or "Use map view"). Drag the corner handles to resize or the centre handle to move it. "Clear" removes it, "Reset to radius" goes back to radius mode. Only places inside the rectangle are shown. Each side is limited to 20 km to keep Overpass requests reasonable.
- Radius and Area are separate modes; switching never mixes their results.

**Place information** — shown only when it exists in the OpenStreetMap record: name, category, cuisine, address, distance (straight line from the selected location), opening hours, phone, website, price (`price_range`/`price`/`charge` tags), description. Missing data is omitted, never invented: no ratings, reviews, photos or menu prices. Selecting a place opens a details panel, a map popup and highlights its card.

**Open now** — when a place has an OSM `opening_hours` value the app evaluates it (in Philippine time, for places inside the Philippines) and shows "Open now · closes 9:00 PM" or "Closed now · opens …". If the hours can't be evaluated with certainty, only the raw hours are shown — never a guess.

**Category matching** — OSM mappers rarely tag chains and neighbourhood eateries with `cuisine`, so the Milk Tea, Pizza, Burgers, Filipino and Korean filters also match the venue name / `brand` tag (e.g. Jollibee, Mang Inasal, Gong Cha, Shakey's). Patterns live in `BRAND_PATTERNS` in `src/lib/places.js`.

**Map** — nearby places are grouped into numbered cluster bubbles at low zoom and split as you zoom in; selecting a card reveals its pin even when it was inside a cluster.

**Directions** — Drive / Walk buttons on every card, in the popup and in the details panel call OSRM, draw the route in forest green, fit the map to it, and show OSRM's distance and duration. "Clear route" removes it; picking another place removes the previous route. If no route exists or the service is down you get a clear error (with Retry) — never made-up numbers. Walking routes come only from the foot-profile server; a driving route is never shown as walking. The details panel also links out to Google Maps, Waze and openstreetmap.org.

**Resilience** — Overpass mirrors are tried one at a time with a 15 s timeout each; Overpass "query timed out" remarks count as failures. Results are cached for 10 minutes in memory and in `sessionStorage`, so a page refresh does not hit the public servers again (radii up to the same 5/10/20 km bucket share a request), requests are debounced, Nominatim is rate-limited to 1 request/second, OSRM to ~1/second. Duplicate OSM ids and the same venue mapped twice (node + building) are merged. Coordinates are validated before any marker is added. When a request fails the app shows an error state with "Try Again" — no fake results.

## Project layout

```
src/App.jsx                      state + layout
src/components/MapView.jsx       Leaflet map, markers, circle, rectangle editor, route line
src/components/BoundaryControls  radius / area controls
src/components/PlaceCard|PlaceDetails|PlaceInfo|RouteSummary
src/components/LocationSearch     Nominatim search + GPS button
src/lib/places.js                Overpass queries, parsing, brand matching, caching, filtering, Nominatim
src/lib/hours.js, useOpenStatus   opening_hours evaluation ("Open now")
src/lib/routing.js               OSRM client
src/lib/usePlaceSearch.js        search hook
src/lib/geo.js, options.js       geometry/format helpers, directions links, constants
src/lib/*.test.js                Vitest unit tests
src/styles.css                   design tokens + responsive layout
tests/e2e.cjs                    optional browser test (see below)
legacy/couples-pages/            parked work-in-progress, NOT part of the build (see below)
.github/workflows/ci.yml         lint + tests + build
```

## Parked: couples features

`legacy/couples-pages/` holds earlier page components for a shared "couple space" (accounts, shared favorites, votes,
food journal, surprise picker, backed by Supabase). They are not built or linted: they import modules that are not in
this repository (`lib/auth`, `lib/couple`, `components/ui`, …), need `react-router-dom` and a Supabase client, and expect
Google-style fields (`rating`, `photoUrl`, `mapsUrl`) that OpenStreetMap does not provide. See `legacy/couples-pages/README.md`
before reviving them.

## Usage policies

Public OSM services are meant for modest use. The app sends a few requests per search, caches results and throttles
Nominatim/OSRM, but browsers cannot set a custom User-Agent. For heavy or commercial use, host your own Overpass /
Nominatim / OSRM instances (or use a provider) and change the endpoint lists in `src/lib/places.js` and
`src/lib/routing.js`. Map data © OpenStreetMap contributors.

## Optional browser test

`tests/e2e.cjs` drives the app with Playwright and answers Overpass/Nominatim/OSRM/tile requests with fixtures, so it
runs offline. Start `npm run dev`, then `npm i --no-save playwright && npx playwright install chromium && npm run test:e2e`.
To use an already-installed Chrome instead, set `CHROME_PATH` (e.g. `CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`).
