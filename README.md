# Love, asa ta kaon? — Less searching, more eating.

A free, no-account food discovery map. Real restaurants, cafés, fast-food, bakeries, milk tea and dessert
shops from OpenStreetMap, with adjustable search boundaries, detailed place info and on-map directions.

## Run locally

1. Install Node.js 18 or newer (LTS).
2. Extract this folder and open a terminal in it.
3. `npm install`
4. `npm run dev` and open the printed URL (http://127.0.0.1:5173).

Production build: `npm run build` (output in `dist/`), preview it with `npm run preview`.

No API keys, accounts, databases or paid services are needed.

## Stack

React + Vite, JavaScript, Leaflet, OpenStreetMap tiles, Overpass API (places), Nominatim (location search),
OSRM (routes), browser Geolocation API.

## What it does

**Search boundary** (header, below the category chips)
- **Radius** mode: 1 / 3 / 5 / 10 / 20 km. A dashed circle with the true radius (in metres) is drawn around the selected location and updates when you change it. Only places inside the circle are listed and pinned.
- **Area** mode: draw a rectangle (click/tap two opposite corners, or "Use map view"). Drag the corner handles to resize or the centre handle to move it. "Clear" removes it, "Reset to radius" goes back to radius mode. Only places inside the rectangle are shown. Each side is limited to 20 km to keep Overpass requests reasonable.
- Radius and Area are separate modes; switching never mixes their results.

**Place information** — shown only when it exists in the OpenStreetMap record: name, category, cuisine, address, distance (straight line from the selected location), opening hours, phone, website, price (`price_range`/`price`/`charge` tags), description. Missing data is omitted, never invented: no ratings, reviews, photos or menu prices. Selecting a place opens a details panel, a map popup and highlights its card.

**Directions** — Drive / Walk buttons on every card, in the popup and in the details panel call OSRM, draw the route in forest green, fit the map to it, and show OSRM's distance and duration. "Clear route" removes it; picking another place removes the previous route. If no route exists or the service is down you get a clear error (with Retry) — never made-up numbers. Walking routes come only from the foot-profile server; a driving route is never shown as walking. "Directions on openstreetmap.org" is kept as an external link.

**Resilience** — Overpass mirrors are tried one at a time with a 28 s timeout each; Overpass "query timed out" remarks count as failures. Results are cached for 10 minutes (radii up to the same 5/10/20 km bucket share a request), requests are debounced, Nominatim is rate-limited to 1 request/second, OSRM to ~1/second. Duplicate OSM ids and the same venue mapped twice (node + building) are merged. Coordinates are validated before any marker is added. When a request fails the app shows an error state with "Try Again" — no fake results.

## Project layout

```
src/App.jsx                      state + layout
src/components/MapView.jsx       Leaflet map, markers, circle, rectangle editor, route line
src/components/BoundaryControls  radius / area controls
src/components/PlaceCard|PlaceDetails|PlaceInfo|RouteSummary
src/components/LocationSearch     Nominatim search + GPS button
src/lib/places.js                Overpass queries, parsing, caching, filtering, Nominatim
src/lib/routing.js               OSRM client
src/lib/usePlaceSearch.js        search hook
src/lib/geo.js, options.js       geometry/format helpers, constants
src/styles.css                   design tokens + responsive layout
tests/e2e.cjs                    optional browser test (see below)
```

## Usage policies

Public OSM services are meant for modest use. The app sends a few requests per search, caches results and throttles
Nominatim/OSRM, but browsers cannot set a custom User-Agent. For heavy or commercial use, host your own Overpass /
Nominatim / OSRM instances (or use a provider) and change the endpoint lists in `src/lib/places.js` and
`src/lib/routing.js`. Map data © OpenStreetMap contributors.

## Optional browser test

`tests/e2e.cjs` drives the app with Playwright and answers Overpass/Nominatim/OSRM/tile requests with fixtures, so it
runs offline. Start `npm run dev`, then `npm i --no-save playwright && npx playwright install chromium && node tests/e2e.cjs`.
