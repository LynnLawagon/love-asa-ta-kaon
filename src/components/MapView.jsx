import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Icon } from './Icon';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function MapView({
  center,
  places = [],
  selectedId,
  onSelectPlace,
  onRecenter,
  fitTrigger,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const markerByIdRef = useRef(new Map());
  const originMarkerRef = useRef(null);
  const onSelectRef = useRef(onSelectPlace);
  onSelectRef.current = onSelectPlace;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const initialCenter = center ? [center.lat, center.lng] : [7.0731, 125.6128];
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);
    setTimeout(handleResize, 120);

    return () => {
      window.removeEventListener('resize', handleResize);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      markerByIdRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update active search/user origin marker & center
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;

    if (originMarkerRef.current) {
      originMarkerRef.current.remove();
    }

    originMarkerRef.current = L.circleMarker([center.lat, center.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#17362a',
      fillOpacity: 1,
    })
      .addTo(map)
      .bindPopup(`<strong>Selected Location</strong><br/>${escapeHtml(center.label)}`);

    map.setView([center.lat, center.lng], Math.max(map.getZoom(), 14));
  }, [center]);

  // Render establishment markers from exact API coordinates
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markerByIdRef.current.clear();

    const bounds = [];
    if (center && Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
      bounds.push([center.lat, center.lng]);
    }

    places.forEach((place) => {
      if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) return;

      const isSelected = place.id === selectedId;
      const icon = L.divIcon({
        className: `osm-pin-wrap${isSelected ? ' is-selected' : ''}`,
        html: '<span class="osm-pin"></span>',
        iconSize: [26, 26],
        iconAnchor: [13, 26],
        popupAnchor: [0, -24],
      });

      const categoryHtml = place.category
        ? `<div class="popup-cat">${escapeHtml(place.category)}</div>`
        : '';
      const addressHtml = place.address
        ? `<div class="popup-addr">${escapeHtml(place.address)}</div>`
        : `<div class="popup-addr popup-muted">Address not listed in OpenStreetMap</div>`;

      const popupContent = `
        <div class="osm-popup">
          <strong class="popup-title">${escapeHtml(place.name)}</strong>
          ${categoryHtml}
          ${addressHtml}
        </div>
      `;

      const marker = L.marker([place.lat, place.lng], { icon, title: place.name })
        .bindPopup(popupContent, { maxWidth: 260 })
        .on('click', () => {
          onSelectRef.current?.(place.id);
        });

      marker.addTo(layer);
      markerByIdRef.current.set(place.id, marker);
      bounds.push([place.lat, place.lng]);
    });

    if (places.length > 0 && bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    } else if (places.length === 1) {
      map.setView([places[0].lat, places[0].lng], 16);
    }
  }, [places, fitTrigger, center]);

  // Highlight selected marker & open popup when a result card is clicked
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markerByIdRef.current.forEach((marker, id) => {
      const el = marker.getElement();
      if (el) {
        el.classList.toggle('is-selected', id === selectedId);
      }
    });

    if (!selectedId) return;
    const activeMarker = markerByIdRef.current.get(selectedId);
    if (activeMarker) {
      const latLng = activeMarker.getLatLng();
      map.panTo(latLng, { animate: true });
      activeMarker.openPopup();
    }
  }, [selectedId]);

  const handleReturnToLocation = () => {
    if (mapRef.current && center) {
      mapRef.current.setView([center.lat, center.lng], 15, { animate: true });
      originMarkerRef.current?.openPopup();
    } else {
      onRecenter?.();
    }
  };

  return (
    <div className="map-wrapper">
      <div ref={containerRef} className="map-canvas" aria-label="Interactive food discovery map" />
      <button
        type="button"
        className="map-recenter-btn"
        onClick={handleReturnToLocation}
        title="Return to your location"
        aria-label="Return to your location"
      >
        <Icon name="crosshair" size={17} />
        <span>Center Location</span>
      </button>
    </div>
  );
}