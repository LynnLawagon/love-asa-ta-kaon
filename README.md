# Love, asa ta kaon? — Food Discovery Map

## Run locally

1. Install Node.js (LTS).
2. Extract this project folder.
3. Open a terminal in this folder.
4. Run `npm install`.
5. Run `npm run dev`.
6. Open the local URL printed by Vite.

No Google Maps key, Firebase, or Supabase account is required.

## Map and food data

- Leaflet renders the interactive map.
- OpenStreetMap provides map tiles and mapped food-place data.
- Overpass API searches for mapped restaurants, cafés, fast-food places, bakeries, and related establishments.
- Nominatim searches for cities, barangays, streets, and landmarks.

Search results depend on what contributors have mapped in OpenStreetMap. Public Overpass and Nominatim services have usage limits and may occasionally be busy. The app caches recent results in memory and tries Overpass servers sequentially rather than sending simultaneous duplicate requests.

## Notes

- The app does not invent restaurants, ratings, prices, or opening hours.
- Browser location permission is required for automatic current-location detection. You can also search for a location manually.
- Public OpenStreetMap services are best for development and modest personal use; follow their usage policies.
