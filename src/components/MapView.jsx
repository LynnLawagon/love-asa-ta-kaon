import { useEffect, useRef, useState } from 'react';
import { GOOGLE_MAPS_MAP_ID, hasGoogle } from '../lib/config';
import { loadGoogleMaps } from '../lib/mapsLoader';
import { Icon } from './Icon';

/**
 * Live Google Map showing only the establishments returned by Google Places.
 * Markers are built from each place's real coordinates.
 */
export function MapView({ center, places = [], selectedId, onSelect, fitKey, height = 460, className = '' }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const meRef = useRef(null);
  const lastFitRef = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!hasGoogle) return undefined;
    let cancelled = false;
    (async () => {
      try {
        await loadGoogleMaps();
        const { Map } = await window.google.maps.importLibrary('maps');
        if (cancelled || !containerRef.current) return;
        mapRef.current = new Map(containerRef.current, {
          center: center ? { lat: center.lat, lng: center.lng } : { lat: 10.3157, lng: 123.8854 },
          zoom: 14,
          mapId: GOOGLE_MAPS_MAP_ID,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: 'cooperative',
          backgroundColor: '#efe4d3',
        });
        setReady(true);
      } catch (err) {
        if (cancelled) return;
        setError(err.message === 'missing-key' ? 'No Google Maps API key is configured.' : err.message);
      }
    })();

    return () => {
      cancelled = true;
      markersRef.current.forEach((marker) => {
        marker.map = null;
      });
      markersRef.current = [];
      meRef.current = null;
      mapRef.current = null;
      lastFitRef.current = null;
      setReady(false);
    };
    // The map is created once; center changes are handled by a separate effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current || !center) return;
    let cancelled = false;
    (async () => {
      try {
        const { AdvancedMarkerElement } = await window.google.maps.importLibrary('marker');
        if (cancelled || !mapRef.current) return;
        if (meRef.current) meRef.current.map = null;
        const dot = document.createElement('div');
        dot.className = 'map-me';
        dot.setAttribute('aria-hidden', 'true');
        meRef.current = new AdvancedMarkerElement({
          map: mapRef.current,
          position: { lat: center.lat, lng: center.lng },
          content: dot,
          title: 'Your location',
          zIndex: 1,
        });
      } catch {
        /* the location dot is cosmetic */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, center?.lat, center?.lng]);

  useEffect(() => {
    if (!ready || !mapRef.current) return undefined;
    let cancelled = false;

    (async () => {
      try {
        const { AdvancedMarkerElement } = await window.google.maps.importLibrary('marker');
        if (cancelled || !mapRef.current) return;

        markersRef.current.forEach((marker) => {
          marker.map = null;
        });
        markersRef.current = [];

        const bounds = new window.google.maps.LatLngBounds();
        places.forEach((place) => {
          if (place.lat == null || place.lng == null) return;
          const pin = document.createElement('button');
          pin.type = 'button';
          pin.className = `map-pin ${place.id === selectedId ? 'is-selected' : ''}`;
          pin.textContent = place.rating ? Number(place.rating).toFixed(1) : '•';
          pin.title = place.name;
          pin.setAttribute('aria-label', `${place.name}${place.rating ? `, rated ${place.rating}` : ''}`);
          pin.addEventListener('click', (event) => {
            event.stopPropagation();
            onSelectRef.current?.(place);
          });

          const marker = new AdvancedMarkerElement({
            map: mapRef.current,
            position: { lat: place.lat, lng: place.lng },
            content: pin,
            title: place.name,
            zIndex: place.id === selectedId ? 20 : 5,
          });
          marker.__place = place;
          markersRef.current.push(marker);
          bounds.extend({ lat: place.lat, lng: place.lng });
        });

        if (places.length === 1) {
          mapRef.current.setCenter({ lat: places[0].lat, lng: places[0].lng });
          mapRef.current.setZoom(16);
        } else if (places.length > 1 && fitKey && lastFitRef.current !== fitKey) {
          lastFitRef.current = fitKey;
          mapRef.current.fitBounds(bounds, 56);
        }
      } catch {
        /* markers failing should not break the page */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [places, selectedId, ready, fitKey]);

  useEffect(() => {
    if (!ready || !mapRef.current || !selectedId) return;
    const marker = markersRef.current.find((item) => item.__place?.id === selectedId);
    if (!marker) return;
    mapRef.current.panTo(marker.position);
    if ((mapRef.current.getZoom() || 0) < 15) mapRef.current.setZoom(15);
  }, [selectedId, ready]);

  useEffect(() => {
    if (!ready || !containerRef.current) return undefined;
    const observer = new ResizeObserver(() => {
      if (mapRef.current) window.google?.maps?.event?.trigger(mapRef.current, 'resize');
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [ready]);

  if (!hasGoogle) {
    return (
      <div className={`map map--notice ${className}`.trim()} style={{ height }}>
        <Icon name="map" size={22} />
        <p>
          <strong>The map needs a Google Maps API key.</strong>
          <span>Add VITE_GOOGLE_MAPS_API_KEY to your .env file, then restart the dev server.</span>
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`map map--notice map--error ${className}`.trim()} style={{ height }}>
        <Icon name="alert" size={22} />
        <p>
          <strong>The map could not load.</strong>
          <span>{error}</span>
        </p>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </div>
    );
  }

  return (
    <div className={`map ${className}`.trim()} style={{ height }}>
      <div ref={containerRef} className="map__canvas" />
      {!ready ? <div className="map__loading">Loading map…</div> : null}
      {places.length === 0 && ready ? <div className="map__hint">No establishments to pin yet.</div> : null}
    </div>
  );
}
