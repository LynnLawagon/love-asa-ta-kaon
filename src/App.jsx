import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, DEFAULT_FILTERS, DISTANCES } from './lib/options';
import { usePlaceSearch } from './lib/usePlaceSearch';
import { LocationSearch } from './components/LocationSearch';
import { MapView } from './components/MapView';
import { PlaceCard, PlaceCardSkeleton } from './components/PlaceCard';
import { Icon, Logo } from './components/Icon';

export default function App() {
  const [location, setLocation] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState(null);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState(null);

  const initialGeoTried = useRef(false);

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
        setSelectedId(null);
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

  const { places, loading, error, reload } = usePlaceSearch(location, filters);

  const fitTrigger = useMemo(
    () => `${location?.lat ?? ''}:${location?.lng ?? ''}:${filters.distanceKm}:${filters.category}:${places.length}`,
    [location, filters.distanceKm, filters.category, places.length]
  );

  const handleSelectLocation = useCallback((nextLoc) => {
    setLocation(nextLoc);
    setSelectedId(null);
    setGeoNotice(null);
  }, []);

  const handleSelectPlace = useCallback((placeId) => {
    setSelectedId(placeId);
    const el = document.getElementById(`place-card-${placeId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <Logo />
          <LocationSearch
            location={location}
            onSelectLocation={handleSelectLocation}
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
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, category: cat.id }));
                    setSelectedId(null);
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="distance-group" role="group" aria-label="Maximum distance">
              <span className="distance-label">Radius:</span>
              {DISTANCES.map((dist) => (
                <button
                  key={dist.id}
                  type="button"
                  className={`chip chip--sm${filters.distanceKm === dist.value ? ' is-active' : ''}`}
                  aria-pressed={filters.distanceKm === dist.value}
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, distanceKm: dist.value }));
                    setSelectedId(null);
                  }}
                >
                  {dist.label}
                </button>
              ))}
            </div>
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
            center={location}
            places={places}
            selectedId={selectedId}
            onSelectPlace={handleSelectPlace}
            onRecenter={() => detectCurrentLocation(false)}
            fitTrigger={fitTrigger}
          />
        </section>

        <aside className="results-pane" aria-label="Nearby food establishments">
          <div className="results-header">
            {!location ? (
              <span className="results-count">Choose a location to discover food places</span>
            ) : loading ? (
              <span className="results-count">Searching OpenStreetMap…</span>
            ) : error ? (
              <span className="results-count">Search paused</span>
            ) : (
              <span className="results-count">
                <strong>{places.length}</strong> {places.length === 1 ? 'establishment' : 'establishments'} within{' '}
                {filters.distanceKm} km
              </span>
            )}
          </div>

          <div className="results-list">
            {!location ? (
              <div className="empty-box">
                <span className="empty-box__icon">
                  <Icon name="mapPin" size={26} />
                </span>
                <h2>Where are you eating?</h2>
                <p>
                  Allow location access or search for a city, municipality, barangay, street, or landmark to discover
                  real nearby food places.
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
            ) : loading ? (
              <>
                <PlaceCardSkeleton />
                <PlaceCardSkeleton />
                <PlaceCardSkeleton />
                <PlaceCardSkeleton />
              </>
            ) : error ? (
              <div className="empty-box empty-box--error" role="alert">
                <span className="empty-box__icon">
                  <Icon name="alert" size={26} />
                </span>
                <h2>Unable to load establishments</h2>
                <p>{error.message}</p>
                <button type="button" className="btn btn--secondary" onClick={reload}>
                  <Icon name="refresh" size={16} />
                  <span>Try Again</span>
                </button>
              </div>
            ) : places.length === 0 ? (
              <div className="empty-box">
                <span className="empty-box__icon">
                  <Icon name="utensils" size={26} />
                </span>
                <h2>No establishments found</h2>
                <p>
                  No matching OpenStreetMap food establishments were found within {filters.distanceKm} km. Try
                  expanding the distance radius or switching to All Food Places.
                </p>
                <div className="empty-box__actions">
                  {filters.category !== 'all' ? (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => setFilters((prev) => ({ ...prev, category: 'all' }))}
                    >
                      Show All Food Places
                    </button>
                  ) : null}
                  {filters.distanceKm < 20 ? (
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
            ) : (
              places.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  selected={place.id === selectedId}
                  origin={location}
                  onSelect={handleSelectPlace}
                />
              ))
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}