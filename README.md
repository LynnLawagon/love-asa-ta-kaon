# Love, asa ta kaon? ❤️

**Less arguing, more eating.**

A couples' food discovery and decision-making app. It finds real restaurants, cafés, fast-food
places and food shops near you from **Google Places API (New)**, lets both partners filter, vote and
get a random pick, and keeps a shared journal of every food date.

---

## What's inside

| Area | What it does |
| --- | --- |
| **Discover** | Live nearby search around your location (or a searched area). Cards show real photo, name, address, Google rating and review count, price level, category, distance, opening status, directions link and save button. |
| **Filters** | Craving (Filipino, Japanese, Korean, Chinese, Italian, American, Seafood, Pizza, Burgers, Ramen, Milk tea, Desserts, Any), place type (restaurants, fast food, cafés, milk tea, desserts, buffets, samgyupsal, street food, bakeries), budget per person (₱150 / ₱300 / ₱500 / ₱800 / ₱1,200 / no limit) and distance (3 / 5 / 10 / 20 km). All combinable. |
| **Live map** | Real Google Map with a marker per returned establishment at its actual coordinates. Click a marker to jump to its card; click a card to highlight its marker. User location dot included. |
| **Surprise Us** | Random pick from the current filtered pool, respecting craving, type, budget, distance, your never-again list and (optionally) places you visited in the last 14 days. "Pick again", "Let's go!" and save. |
| **We Both Agree** | Each partner votes yes/pass on places; the list ranks by combined votes and highlights "Both agree". |
| **Our Favorites** | Shared wishlist with collections (Wishlist, Date night, Quick bites, Cafés & desserts, Special occasion), who saved each place, directions, removal. |
| **Date Journal** | Date visited, overall rating, food quality, affordability, ambiance, notes, up to four photos, optional total spend and cuisine, verdict. Full chronological history. |
| **Never Again** | Block a place with a reason (not worth the price, bad experience, not our type, never again). Blocked places are excluded from Discover and Surprise unless you opt in, and can be allowed again. |
| **Our Space** | Couple name, invite code, members, leave space, and shared statistics (dates, average rating, total spent, favorite cuisine, most visited, places saved, both-agreed count, dates-per-month chart). |
| **Auth** | Email + password registration, login, logout, session persistence, protected routes. |
| **Couple mode** | One couple space, max two members, unique 6-character invite code, strict per-couple data isolation via Supabase RLS. |

### Honest data rules

- No restaurant, rating, photo, address or opening hour is hardcoded or invented. Everything comes
  from Google Places at request time.
- Budget filtering uses Google's published `priceRange`, or its price level as a clearly labelled
  **estimate**. Places that publish no price are still listed and marked "price not published".
- Missing API key, denied location permission, quota/rate limits and Google errors each produce a
  specific, readable state instead of fake content.

---

## Stack

- **Frontend:** React 18 + Vite, hand-written CSS (no UI framework), inline SVG icons.
- **Maps:** Google Maps JavaScript API (`AdvancedMarkerElement`, Map ID).
- **Places:** Google Places API (New) — `places:searchNearby` and `places:searchText` via REST.
- **Auth + database + photo storage:** Supabase (Postgres, RLS, Storage).
- **Hosting:** static SPA — Vercel or Netlify configs included.

---

## Quick start

```bash
npm install
cp .env.example .env      # then fill in the keys below
npm run dev               # http://127.0.0.1:5173
```

The app runs immediately without any keys, in a clearly labelled **local preview mode**: accounts,
couple spaces, invite codes, favorites, votes, journal entries and never-again lists all work and
persist in this browser. Restaurant search needs the Google key; shared accounts need Supabase.

### 1. Google Maps Platform

1. Create a project in [Google Cloud Console](https://console.cloud.google.com/) and enable:
   - **Maps JavaScript API**
   - **Places API (New)**
2. Create an API key under **APIs & Services → Credentials**.
3. Restrict the key:
   - **Application restrictions:** HTTP referrers → add your production domain and, for local
     development, `http://127.0.0.1:5173/*` and `http://localhost:5173/*`.
   - **API restrictions:** only the two APIs above.
4. Put the key in `.env`:

```dotenv
VITE_GOOGLE_MAPS_API_KEY=your-key
VITE_GOOGLE_MAPS_MAP_ID=DEMO_MAP_ID
```

`DEMO_MAP_ID` works for development. For production, create a vector Map ID in Google Cloud Console
and use it here.

> **Billing note:** rating, review count, price level, price range and opening hours are Places API
> (New) *Enterprise* fields; searches therefore bill at the Enterprise SKU. Set a quota/budget alert
> in Google Cloud. The field mask is defined once in `src/lib/places.js`.

### 2. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql). It creates all tables,
   triggers, RPCs, row-level security policies and the public `date-photos` storage bucket.
3. Copy **Project URL** and **anon public key** from *Project Settings → API* into `.env`:

```dotenv
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

4. Authentication → Providers → Email is enabled by default. For a frictionless demo you can turn
   **Confirm email** off; otherwise new users must click the confirmation link before logging in.

Restart the dev server after changing `.env` — Vite bakes `VITE_*` variables at startup.

---

## Data model

```
auth.users ──1:1── profiles
couples ──1:N── couple_members ──N:1── profiles        (max 2 members, enforced by trigger)
couples ──1:N── favorites                              (unique per couple + Google place_id)
couples ──1:N── restaurant_votes                       (unique per couple + place + user)
couples ──1:N── food_experiences                       (photos[], verdict, ratings, spend)
couples ──1:N── blocked_places                         (unique per couple + place)
```

- `couples`, `couple_members`, `favorites`, `restaurant_votes`, `food_experiences` and
  `blocked_places` all have RLS enabled.
- Every policy checks `public.is_couple_member(couple_id)` — a `SECURITY DEFINER` helper so policies
  never recurse — and inserts additionally require the acting user's own id.
- `create_couple`, `join_couple` and `leave_couple` are `SECURITY DEFINER` RPCs so membership can
  only change through validated paths (invite code, two-member cap, last-member cleanup).
- Photos are uploaded to `date-photos/<couple_id>/<uuid>.jpg`; storage policies only allow members
  of that couple to upload or delete inside their own folder.

---

## Project structure

```
src/
  App.jsx                    routes + providers
  styles.css                 full design system and responsive layout
  lib/
    config.js                env flags (supabase / local mode, google key)
    db.js                    single backend interface
    supabaseBackend.js       auth, couple RPCs, all couple-scoped queries
    localBackend.js          clearly-labelled localStorage fallback
    auth.jsx                 session context
    couple.jsx               couple space + favorites/votes/journal context
    prefs.jsx                persisted filters and location
    toast.jsx                notifications
    places.js                Places API (New) client, normalisation, friendly errors
    mapsLoader.js            Maps JavaScript API singleton loader
    usePlaceSearch.js        debounced, cancellable, paginated search hook
    geo.js                   haversine distance, price interpretation, directions
    options.js               filter vocabulary (cravings, types, budgets, distances)
  components/                icons, UI primitives, place card, map, filters, dialogs, shell
  pages/                     Landing, Auth, Discover, Surprise, Favorites, Vote, Journal, Couple
supabase/schema.sql          database + RLS + storage
```

---

## Deploy

Both configs are included and assume `npm run build` → `dist`.

- **Vercel:** import the repo; `vercel.json` handles the SPA rewrite. Add the four `VITE_*`
  environment variables in Project Settings.
- **Netlify:** `netlify.toml` sets build command, publish directory and SPA redirect. Add the same
  environment variables under Site configuration → Environment variables.

After deploying, add the production domain to the Google key's HTTP referrer restrictions, and add
the production URL to Supabase **Authentication → URL Configuration** (Site URL and redirect URLs).

---

## Verification notes

- `npm run build` passes (production Vite build, no warnings other than a bundle-size advisory).
- Exercised in local preview mode, in the browser:
  - sign up, create a couple space, invite code generation, sign out, sign in;
  - a second account joining with the invite code, with both names shown in the space;
  - a third account rejected with “That couple space already has two members.”;
  - a journal entry created by one partner, visible to the other with notes, author, ratings and
    shared statistics; the never-again tab and per-month chart render;
  - empty states for favorites, votes and the journal, plus mobile navigation and sign-out.
- Not verified without credentials: live Places searches, map rendering, favorites/votes saved from
  real Google places, and Supabase-backed auth, RLS and photo upload. Those code paths are complete
  but need your own keys to exercise. Missing-key, missing-location, denied-permission and API-error
  states were checked in the UI.
