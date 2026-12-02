# Parked: couples pages

These files were moved out of `src/pages/` because nothing renders them (`src/main.jsx` mounts `App.jsx` directly) and
they cannot compile on their own. Nothing here is imported, built, linted or tested.

## What is missing

- Modules imported by the pages that do not exist in the repo:
  `lib/auth`, `lib/couple`, `lib/toast`, `lib/config`, `lib/format`, `lib/prefs`,
  `components/ui`, `components/ConfigNotice`, `components/ExperienceForm`, `components/FilterPanel`,
  `components/LocationPicker`.
- Dependencies: `react-router-dom` and a Supabase client (`@supabase/supabase-js`).
- `supabase/schema.sql` (mentioned in `Couple.jsx`) and `public/images/hero-table.jpg`.
- `Vote.jsx` imports `directionsUrl` from `lib/geo`; the current helper is `osmDirectionsUrl` (plus `googleMapsUrl`, `wazeUrl`).
- The pages expect `rating`, `photoUrl`, `mapsUrl`, `priceLabel` on places. OpenStreetMap does not provide these, so
  they have to come from the couple's own data (journal entries, saved notes) or be dropped.

## If you revive this

Security points to handle in the backend, not the UI: enable row-level security so each couple only sees its own rows;
rate-limit and expire the six-character invite code (it currently lets anyone holding it take the second spot);
require passwords of at least 8 characters; and never store passwords in browser storage in "local preview" mode.
