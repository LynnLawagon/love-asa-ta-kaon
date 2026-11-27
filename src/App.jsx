import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, DEFAULT_FILTERS } from './lib/options';
import { usePlaceSearch } from './lib/usePlaceSearch';
import { fetchRoute } from './lib/routing';
import { bboxProblem } from './lib/geo';
import { LocationSearch } from './components/LocationSearch';
import { BoundaryControls } from './components/BoundaryControls';
import { MapView } from './components/MapView';
import { PlaceCard, PlaceCardSkeleton } from './components/PlaceCard';
import { PlaceDetails } from './components/PlaceDetails';
import { RouteSummary } from './components/RouteSummary';
import { Icon, Logo } from './components/Icon';

const IDLE_ROUTE = { status: 'idle', placeId: null, profile: 'driving' };

export default function App() {
  const [location, setLocation] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [mode, setMode] = useState('radius'); // 'radius' | 'area'
  const [bbox, setBbox] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [route, setRoute] = useState(IDLE_ROUTE);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState(null);
  const [notice, setNotice] = useState(null);

  const mapRef = useRef(null);
  const initialGeoTried = useRef(false);
  const routeAbortRef = useRef(null);
  const routeRef = useRef(route);
  routeRef.current = route;
  const locationRef = useRef(location);
  locationRef.current = location;

  /* ---------- Location ---------- */

  const detectCurrentLocation = useCallback((silent = false) => {
    if (!navigator.geolocation) {
      if (!silent) {
        setGeoNotice('Geolocation is not supported by your browser. Search for a city or landmark above.');
      }
      return;
    }

    setLocating(true);
    if (!silent) setGeoNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: 'My Current Location',
          source: 'gps',
        });
        setGeoNotice(null);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (!silent) {
          setGeoNotice(
            err.code === 1
              ? 'Location access was denied. Search for any city, barangay, or landmark above.'
              : 'Could not detect your current GPS position. Search for a location above.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

  // Attempt automatic geolocation on initial load
  useEffect(() => {
    if (initialGeoTried.current) return;
    initialGeoTried.current = true;
    detectCurrentLocation(true);
  }, [detectCurrentLocation]);

  /* ---------- Routes ---------- */

  const clearRoute = useCallback(() => {
    routeAbortRef.current?.abort();
    routeAbortRef.current = null;
    setRoute(IDLE_ROUTE);
  }, []);

  const startRoute = useCallback(async (place, profile) => {
    routeAbortRef.current?.abort();
    setSelectedId(place.id);

    const start = locationRef.current;
    if (!start) {
      routeAbortRef.current = null;
      setRoute({
        status: 'error',
        placeId: place.id,
        profile,
        message: 'Set your starting location first (My Location or search for a place).',
        retryable: false,
      });
      return;
    }

    const controller = new AbortController();
    routeAbortRef.current = controller;
    setRoute({ status: 'loading', placeId: place.id, profile });

    try {
      const result = await fetchRoute(start, place, profile, controller.signal);
      if (controller.signal.aborted) return;
      setRoute({ status: 'ready', placeId: place.id, ...result });
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError') return;
      setRoute({
        status: 'error',
        placeId: place.id,
        profile,
        message: err.message || 'The route could not be calculated.',
        retryable: !err.code || err.code === 'unavailable',
      });
    }
  }, []);

  /* ---------- Search area ---------- */

  const area = useMemo(() => {
    if (mode === 'radius') {
      return location ? { type: 'radius', center: location, radiusKm: filters.distanceKm } : null;
    }
    return bbox ? { type: 'bbox', bbox } : null;
  }, [mode, location, filters.distanceKm, bbox]);

  const { places, totalFound, loading, error, reload } = usePlaceSearch(area, location, filters.category);

  const placesRef = useRef(places);
  placesRef.current = places;

  const selectedPlace = useMemo(() => places.find((p) => p.id === selectedId) || null, [places, selectedId]);

  // A new location starts a fresh search: drop the old selection and route.
  useEffect(() => {
    setSelectedId(null);
    clearRoute();
  }, [location, clearRoute]);

  // If the selected place is no longer part of the results, drop it and its route.
  useEffect(() => {
    if (selectedId && !places.some((p) => p.id === selectedId)) {
      setSelectedId(null);
      clearRoute();
    }
  }, [places, selectedId, clearRoute]);

  // Transient notices (area size problems etc.)
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const selectPlace = useCallback(
    (placeId) => {
      setSelectedId(placeId);
      if (routeRef.current.placeId && routeRef.current.placeId !== placeId) clearRoute();
    },
    [clearRoute]
  );

  const selectPlaceFromMap = useCallback(
    (placeId) => {
      selectPlace(placeId);
      document.getElementById(`place-card-${placeId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    [selectPlace]
  );

  const routeFromMap = useCallback(
    (placeId, profile) => {
      const place = placesRef.current.find((p) => p.id === placeId);
      if (place) startRoute(place, profile);
    },
    [startRoute]
  );

  const closeDetails = useCallback(() => {
    setSelectedId(null);
    clearRoute();
  }, [clearRoute]);

  /* ---------- Boundary controls ---------- */

  const changeMode = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setDrawing(nextMode === 'area' && !bbox);
    setNotice(null);
  };

  const useMapView = () => {
    const box = mapRef.current?.getViewBbox();
    if (!box) return;
    const problem = bboxProblem(box);
    if (problem) {
      setNotice(`${problem} Zoom the map in or out and try again.`);
      return;
    }
    setBbox(box);
    setDrawing(false);
  };

  const clearArea = () => {
    setBbox(null);
    setDrawing(false);
  };

  const resetToRadius = () => {
    setBbox(null);
    setDrawing(false);
    setMode('radius');
    setFilters((prev) => ({ ...prev, distanceKm: DEFAULT_FILTERS.distanceKm }));
  };

  const setCategory = (category) => setFilters((prev) => ({ ...prev, category }));

  /* ---------- Render helpers ---------- */

  const categoryLabel = CATEGORIES.find((c) => c.id === filters.category)?.label;
  const boundaryText = mode === 'radius' ? `within ${filters.distanceKm} km` : 'inside your area';
  const canRoute = Boolean(location);
  const routeTarget = route.placeId ? places.find((p) => p.id === route.placeId) : null;

  const renderResults = () => {
    if (!area) {
      return mode === 'radius' ? (
        <div className="empty-box">
          <span className="empty-box__icon">
            <Icon name="mapPin" size={26} />
          </span>
          <h2>Where are you eating?</h2>
          <p>
            Allow location access or search for a city, municipality, barangay, street, or landmark to discover real
            nearby food places.
          </p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => detectCurrentLocation(false)}
            disabled={locating}
          >
            <Icon name="crosshair" size={16} />
            <span>{locating ? 'Detecting location…' : 'Use My Current Location'}</span>
          </button>
        </div>
      ) : (
        <div className="empty-box">
          <span className="empty-box__icon">
            <Icon name="rectangle" size={26} />
          </span>
          <h2>Draw your search area</h2>
          <p>
            Click two opposite corners on the map, or zoom to the neighbourhood you want and choose “Use map view”.
            Only establishments inside the rectangle are shown.
          </p>
          <div className="empty-box__actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={() => setDrawing(true)}>
              <Icon name="rectangle" size={15} />
              <span>Draw area</span>
            </button>
            <button type="button" className="btn btn--outline btn--sm" onClick={useMapView}>
              <span>Use map view</span>
            </button>
          </div>
        </div>
      );
    }

    if (loading) {
      return (
        <div className="place-list">
          {[0, 1, 2, 3].map((i) => (
            <PlaceCardSkeleton key={i} />
          ))}
        </div>
      );
    }

    if (error) {
      return (
        <div className="empty-box empty-box--error" role="alert">
          <span className="empty-box__icon">
            <Icon name="alert" size={26} />
          </span>
          <h2>Unable to load establishments</h2>
          <p>{error.message}</p>
          {error.detail ? <p className="fine-print">{error.detail}</p> : null}
          <button type="button" className="btn btn--outline" onClick={reload}>
            <Icon name="refresh" size={16} />
            <span>Try Again</span>
          </button>
        </div>
      );
    }

    if (places.length === 0) {
      const hiddenByCategory = totalFound > 0 && filters.category !== 'all';
      return (
        <div className="empty-box">
          <span className="empty-box__icon">
            <Icon name="utensils" size={26} />
          </span>
          <h2>No establishments found</h2>
          <p>
            {hiddenByCategory
              ? `OpenStreetMap lists food places here, but none match “${categoryLabel}” ${boundaryText}.`
              : `No matching OpenStreetMap food establishments were found ${boundaryText}. ${
                  mode === 'radius' ? 'Try a wider radius.' : 'Try drawing a larger area.'
                }`}
          </p>
          <div className="empty-box__actions">
            {filters.category !== 'all' ? (
              <button type="button" className="btn btn--outline btn--sm" onClick={() => setCategory('all')}>
                Show All Food Places
              </button>
            ) : null}
            {mode === 'radius' && filters.distanceKm < 20 ? (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => setFilters((prev) => ({ ...prev, distanceKm: 20 }))}
              >
                Expand to 20 km
              </button>
            ) : null}
          </div>
        </div>
      );
    }

    return (
      <div className="place-list">
        {places.map((place) => (
          <PlaceCard
            key={place.id}
            place={place}
            selected={place.id === selectedId}
            routeProfile={route.placeId === place.id && route.status !== 'idle' ? route.profile : null}
            canRoute={canRoute}
            onSelect={selectPlace}
            onRoute={startRoute}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <Logo />
          <LocationSearch
            location={location}
            onSelectLocation={setLocation}
            onUseCurrentLocation={() => detectCurrentLocation(false)}
            locating={locating}
          />
        </div>

        <div className="filterbar">
          <div className="filterbar__inner">
            <div className="category-scroll" role="group" aria-label="Food categories">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`chip${filters.category === cat.id ? ' is-active' : ''}`}
                  aria-pressed={filters.category === cat.id}
                  onClick={() => setCategory(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <BoundaryControls
              mode={mode}
              onModeChange={changeMode}
              radiusKm={filters.distanceKm}
              onRadiusChange={(km) => setFilters((prev) => ({ ...prev, distanceKm: km }))}
              bbox={bbox}
              drawing={drawing}
              onToggleDrawing={() => setDrawing((d) => !d)}
              onUseMapView={useMapView}
              onClearArea={clearArea}
              onResetToRadius={resetToRadius}
            />
          </div>
        </div>
      </header>

      {geoNotice ? (
        <div className="banner-notice" role="status">
          <Icon name="mapPin" size={16} />
          <span>{geoNotice}</span>
        </div>
      ) : null}

      <main className="workspace">
        <section className="map-pane" aria-label="Map view">
          <MapView
            ref={mapRef}
            center={location}
            mode={mode}
            radiusKm={filters.distanceKm}
            bbox={bbox}
            drawing={drawing}
            places={places}
            selectedId={selectedPlace?.id ?? null}
            routeLine={route.status === 'ready' ? route.coordinates : null}
            onSelectPlace={selectPlaceFromMap}
            onRoute={routeFromMap}
            onBboxChange={setBbox}
            onDrawingEnd={() => setDrawing(false)}
            onNotice={setNotice}
            onRecenter={() => detectCurrentLocation(false)}
          >
            {loading ? (
              <div className="map-chip" role="status">
                <span className="spinner spinner--sm" aria-hidden="true" />
                Searching OpenStreetMap…
              </div>
            ) : null}
            {drawing ? (
              <div className="map-chip map-chip--accent" role="status">
                Click two opposite corners to draw the search area · Esc to cancel
              </div>
            ) : null}
            {notice ? (
              <div className="map-toast" role="alert">
                <Icon name="alert" size={16} />
                <span>{notice}</span>
              </div>
            ) : null}
            <RouteSummary
              route={route}
              placeName={routeTarget?.name || 'the selected place'}
              onClear={clearRoute}
              onRetry={() => routeTarget && startRoute(routeTarget, route.profile)}
            />
          </MapView>
        </section>

        <aside className="results-pane" aria-label="Nearby food establishments">
          <div className="results-header">
            {!area ? (
              <span className="results-count">
                {mode === 'radius' ? 'Choose a location to discover food places' : 'Draw an area to search'}
              </span>
            ) : loading ? (
              <span className="results-count">Searching OpenStreetMap…</span>
            ) : error ? (
              <span className="results-count">Search paused</span>
            ) : (
              <span className="results-count">
                <strong>{places.length}</strong> {places.length === 1 ? 'establishment' : 'establishments'}{' '}
                {boundaryText}
                {filters.category !== 'all' ? <span className="results-count__cat"> · {categoryLabel}</span> : null}
              </span>
            )}
            {location ? (
              <span className="results-origin" title={location.label}>
                <Icon name="mapPin" size={13} />
                <span>{location.shortLabel || location.label}</span>
              </span>
            ) : null}
          </div>

          {selectedPlace ? (
            <PlaceDetails
              place={selectedPlace}
              origin={location}
              route={route}
              canRoute={canRoute}
              onRoute={startRoute}
              onClearRoute={clearRoute}
              onClose={closeDetails}
            />
          ) : null}

          <div className="results-list">{renderResults()}</div>
        </aside>
      </main>
    </div>
  );
}
