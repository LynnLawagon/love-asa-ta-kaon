# Love, asa ta kaon?

A couples food-discovery app. This version uses free OpenStreetMap community data instead of Google Maps Platform.

## Free services used
- **Leaflet** — interactive map library (loaded from its public CDN).
- **OpenStreetMap** — map tiles and community-maintained place data.
- **Overpass API** — searches mapped restaurants, cafés, fast-food places, bakeries and other food businesses.
- **Nominatim** — converts a manually entered Philippine city, barangay or landmark into coordinates.
- **localStorage** — local accounts, favorites, couple data and journal data when Supabase is not configured.
- **Supabase (optional)** — shared accounts and data across devices.

## Run locally
1. Install Node.js (LTS).
2. Extract this folder and open it in a terminal.
3. Run `npm install`.
4. Run `npm run dev`.
5. Open the local URL printed by Vite.

No Google API key and no Supabase account are required for local testing.

## Important data limitations
OpenStreetMap is community-maintained. A restaurant appears only if someone has mapped it and tagged it appropriately. Coverage and detail vary by area. This app does **not** invent missing restaurants, ratings, prices, photos or opening hours. Ratings, prices, photos and live opening status are intentionally shown as unavailable when OpenStreetMap does not provide them. Budget filters cannot verify a restaurant's actual menu prices.

## Responsible use of public services
This project uses public community services for a small prototype. Overpass instances can be busy and are not guaranteed to be available. Search only when a user requests it, avoid repeated refreshes, and cache results if you deploy to a wider audience. Public OSM tile servers are best-effort; follow their tile usage policy and keep visible OpenStreetMap attribution. Nominatim has a strict maximum of one request per second per application and must not be used for client-side autocomplete.

For a larger public launch, use a hosted OSM-derived tile provider and a commercial/hosted POI search provider, or operate your own infrastructure.

## Data-source policies
- https://operations.osmfoundation.org/policies/tiles/
- https://operations.osmfoundation.org/policies/nominatim/
- https://wiki.openstreetmap.org/wiki/Overpass_API
- https://leafletjs.com/examples/quick-start/

## Optional Supabase
Leave `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` empty to use local browser storage. To enable shared accounts, configure Supabase and run `supabase/schema.sql` in its SQL editor.
