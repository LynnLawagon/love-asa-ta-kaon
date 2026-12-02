import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import { Icon } from './Icon';
import { DEFAULT_MAP_CENTER, TRAVEL_PROFILES } from '../lib/options';
import { bboxFromCorners, bboxProblem, formatDistance, isValidCoord } from '../lib/geo';

const FOREST = '#173D32';
const CHERRY = '#A52A3A';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const pinSvg = (fill, w, h) =>
  `<svg viewBox="0 0 32 40" width="${w}" height="${h}" aria-hidden="true">` +
  `<path d="M16 38S3 25.5 3 15.5a13 13 0 0 1 26 0C29 25.5 16 38 16 38Z" fill="${fill}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>` +
  `<circle cx="16" cy="15.5" r="5" fill="#fff"/></svg>`;

const DEFAULT_ICON = L.divIcon({
  className: 'osm-pin-wrap',
  html: pinSvg(FOREST, 30, 38),
  iconSize: [30, 38],
  iconAnchor: [15, 38],
  popupAnchor: [0, -34],
});

const SELECTED_ICON = L.divIcon({
  className: 'osm-pin-wrap is-selected',
  html: pinSvg(CHERRY, 40, 50),
  iconSize: [40, 50],
  iconAnchor: [20, 50],
  popupAnchor: [0, -46],
});

const HANDLE_ICON = L.divIcon({
  className: 'area-handle-wrap',
  html: '<span class="area-handle"></span>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const MOVE_ICON = L.divIcon({
  className: 'area-handle-wrap',
  html: '<span class="area-handle area-handle--move"></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

/** Cluster bubble: size and colour step up with the number of places it hides. */
function clusterIcon(cluster) {
  const count = cluster.getChildCount();
  const size = count < 10 ? 'sm' : count < 50 ? 'md' : 'lg';
  const px = size === 'sm' ? 40 : size === 'md' ? 46 : 52;
  return L.divIcon({
    className: 'marker-cluster-wrap',
    html: `<div class="marker-cluster marker-cluster--${size}"><span>${count}</span></div>`,
    iconSize: [px, px],
  });
}

const AREA_STYLE = {
  color: FOREST,
  weight: 2.5,
  dashArray: '8 6',
  fillColor: FOREST,
  fillOpacity: 0.07,
  interactive: false,
};

function popupHtml(place, canRoute) {
  const meta = [place.category, ...place.cuisines.slice(0, 2).map((c) => c.replace(/_/g, ' '))].filter(Boolean);
  const rows = [];
  rows.push(
    place.address
      ? `<div class="popup-row">${escapeHtml(place.address)}</div>`
      : '<div class="popup-row popup-muted">Address not listed in OpenStreetMap</div>'
  );
  const distance = formatDistance(place.distanceKm);
  if (distance) rows.push(`<div class="popup-row"><strong>${escapeHtml(distance)}</strong> away</div>`);
  if (place.openingHours) rows.push(`<div class="popup-row">Hours: ${escapeHtml(place.openingHours)}</div>`);
  if (place.phone) rows.push(`<div class="popup-row">Phone: ${escapeHtml(place.phone)}</div>`);
  if (place.price) rows.push(`<div class="popup-row">Price: ${escapeHtml(place.price)}</div>`);

  const id = escapeHtml(place.id);
  const disabled = canRoute ? '' : ' disabled title="Set your location to get directions"';
  const buttons = Object.values(TRAVEL_PROFILES)
    .map(
      (p) =>
        `<button type="button" class="popup-btn${p.id === 'driving' ? ' popup-btn--primary' : ''}" data-route="${p.id}" data-place-id="${id}"${disabled}>${p.label}</button>`
    )
    .join('');

  return `<div class="osm-popup">
    <strong class="popup-title">${escapeHtml(place.name)}</strong>
    ${meta.length ? `<div class="popup-cat">${escapeHtml(meta.join(' · '))}</div>` : ''}
    ${rows.join('')}
    <div class="popup-actions">${buttons}</div>
  </div>`;
}

export const MapView = forwardRef(function MapView(
  {
    center,
    mode,
    radiusKm,
    bbox,
    drawing,
    places = [],
    selectedId,
    routeLine,
    onSelectPlace,
    onRoute,
    onBboxChange,
    onDrawingEnd,
    onNotice,
    onRecenter,
    children,
  },
  ref
) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const markerByIdRef = useRef(new Map());
  const originMarkerRef = useRef(null);
  const circleRef = useRef(null);
  const routeLayerRef = useRef(null);

  // Latest props for long-lived Leaflet handlers.
  const live = useRef({});
  live.current = { onSelectPlace, onRoute, onBboxChange, onDrawingEnd, onNotice, bbox, selectedId, center, canRoute: Boolean(center) };

  useImperativeHandle(ref, () => ({
    /** Current visible map area inset by 20%, as a search rectangle. */
    getViewBbox() {
      const map = mapRef.current;
      if (!map) return null;
      const b = map.getBounds().pad(-0.2);
      return { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() };
    },
  }));

  /* ---- Map init ---- */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const start = center || DEFAULT_MAP_CENTER;
    const map = L.map(containerRef.current, { center: [start.lat, start.lng], zoom: 14, zoomControl: true });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Dense areas can return hundreds of places; clustering keeps the map fast and readable.
    markersLayerRef.current = new MarkerClusterGroup({
      iconCreateFunction: clusterIcon,
      maxClusterRadius: 50,
      disableClusteringAtZoom: 17,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      chunkedLoading: true,
    }).addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // Development-only handle used by browser tests; stripped from production builds.
    if (import.meta.env.DEV) window.__lmap = map;

    // Popup buttons are plain HTML, so wire them up when a popup opens.
    map.on('popupopen', (event) => {
      const el = event.popup.getElement();
      if (!el) return;
      el.querySelectorAll('[data-route]').forEach((btn) => {
        btn.addEventListener('click', () => {
          live.current.onRoute?.(btn.getAttribute('data-place-id'), btn.getAttribute('data-route'));
        });
      });
    });

    const resizeObserver = new ResizeObserver(() => map.invalidateSize());
    resizeObserver.observe(containerRef.current);

    const markerById = markerByIdRef.current;
    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      markerById.clear();
    };
    // Map is created exactly once; later `center` changes are handled by other effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- Selected location marker ---- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    originMarkerRef.current?.remove();
    originMarkerRef.current = null;
    if (!center) return undefined;

    originMarkerRef.current = L.circleMarker([center.lat, center.lng], {
      radius: 9,
      color: '#ffffff',
      weight: 3.5,
      fillColor: FOREST,
      fillOpacity: 1,
    })
      .addTo(map)
      .bindPopup(`<strong>Starting point</strong><br/>${escapeHtml(center.label)}`);
    return () => {
      originMarkerRef.current?.remove();
      originMarkerRef.current = null;
    };
  }, [center]);

  /* ---- Radius circle (true search radius, in metres) ---- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    circleRef.current?.remove();
    circleRef.current = null;
    if (mode !== 'radius' || !center) return undefined;

    circleRef.current = L.circle([center.lat, center.lng], {
      radius: radiusKm * 1000,
      color: FOREST,
      weight: 2.5,
      dashArray: '8 6',
      fillColor: FOREST,
      fillOpacity: 0.06,
      interactive: false,
    }).addTo(map);
    return () => {
      circleRef.current?.remove();
      circleRef.current = null;
    };
  }, [center, mode, radiusKm]);

  /* ---- Frame the boundary when the location, radius or mode changes ---- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== 'radius' || !center || !circleRef.current) return;
    map.fitBounds(circleRef.current.getBounds(), { padding: [24, 24], animate: true });
  }, [center, mode, radiusKm]);

  useEffect(() => {
    const map = mapRef.current;
    const box = live.current.bbox;
    if (!map || mode !== 'area' || !box) return;
    map.fitBounds([[box.south, box.west], [box.north, box.east]], { padding: [40, 40], animate: true });
    // Only when switching into area mode; drawing/adjusting must not move the map.
  }, [mode]);

  /* ---- Rectangular search area with drag handles ---- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== 'area' || !bbox) return undefined;

    const group = L.layerGroup().addTo(map);
    let cur = { ...bbox };
    const boundsOf = (b) => [[b.south, b.west], [b.north, b.east]];
    const cornersOf = (b) => [
      [b.south, b.west],
      [b.north, b.west],
      [b.north, b.east],
      [b.south, b.east],
    ];
    const centerOf = (b) => [(b.south + b.north) / 2, (b.west + b.east) / 2];

    const rect = L.rectangle(boundsOf(cur), AREA_STYLE).addTo(group);
    const cornerMarkers = cornersOf(cur).map((point) =>
      L.marker(point, { icon: HANDLE_ICON, draggable: true, keyboard: false, zIndexOffset: 2000, title: 'Drag to resize' }).addTo(group)
    );
    const moveMarker = L.marker(centerOf(cur), {
      icon: MOVE_ICON,
      draggable: true,
      keyboard: false,
      zIndexOffset: 2000,
      title: 'Drag to move the whole area',
    }).addTo(group);

    const sync = (skip) => {
      rect.setBounds(boundsOf(cur));
      cornersOf(cur).forEach((point, index) => {
        if (index !== skip) cornerMarkers[index].setLatLng(point);
      });
      if (skip !== 'move') moveMarker.setLatLng(centerOf(cur));
    };

    const commit = () => {
      const problem = bboxProblem(cur);
      if (problem) {
        live.current.onNotice?.(problem);
        cur = { ...bbox };
        sync(-1);
        return;
      }
      live.current.onBboxChange?.({ ...cur });
    };

    cornerMarkers.forEach((marker, index) => {
      let opposite = null;
      marker.on('dragstart', () => {
        opposite = cornersOf(cur)[(index + 2) % 4];
      });
      marker.on('drag', (event) => {
        if (!opposite) return;
        const { lat, lng } = event.target.getLatLng();
        cur = bboxFromCorners(
          { lat: Math.max(-85, Math.min(85, lat)), lng },
          { lat: opposite[0], lng: opposite[1] }
        );
        sync(index);
      });
      marker.on('dragend', commit);
    });

    let moveStart = null;
    let boxStart = null;
    moveMarker.on('dragstart', () => {
      moveStart = moveMarker.getLatLng();
      boxStart = { ...cur };
    });
    moveMarker.on('drag', () => {
      if (!moveStart) return;
      const now = moveMarker.getLatLng();
      let dLat = now.lat - moveStart.lat;
      const dLng = now.lng - moveStart.lng;
      dLat = Math.max(-85 - boxStart.south, Math.min(85 - boxStart.north, dLat));
      cur = {
        south: boxStart.south + dLat,
        north: boxStart.north + dLat,
        west: boxStart.west + dLng,
        east: boxStart.east + dLng,
      };
      sync('move');
    });
    moveMarker.on('dragend', commit);

    return () => {
      group.remove();
    };
  }, [bbox, mode]);

  /* ---- Click-to-draw (two opposite corners) ---- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !drawing) return undefined;

    const container = map.getContainer();
    container.classList.add('is-drawing');
    map.doubleClickZoom.disable();

    let anchor = null;
    let preview = null;
    const clearPreview = () => {
      preview?.remove();
      preview = null;
    };

    const onClick = (event) => {
      if (!anchor) {
        anchor = event.latlng;
        return;
      }
      const box = bboxFromCorners(anchor, event.latlng);
      const problem = bboxProblem(box);
      if (problem) {
        live.current.onNotice?.(problem);
        anchor = null;
        clearPreview();
        return;
      }
      live.current.onBboxChange?.(box);
      live.current.onDrawingEnd?.();
    };
    const onMove = (event) => {
      if (!anchor) return;
      const b = L.latLngBounds(anchor, event.latlng);
      if (preview) preview.setBounds(b);
      else preview = L.rectangle(b, { ...AREA_STYLE, fillOpacity: 0.12 }).addTo(map);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') live.current.onDrawingEnd?.();
    };

    map.on('click', onClick);
    map.on('mousemove', onMove);
    document.addEventListener('keydown', onKey);

    return () => {
      map.off('click', onClick);
      map.off('mousemove', onMove);
      document.removeEventListener('keydown', onKey);
      clearPreview();
      map.doubleClickZoom.enable();
      container.classList.remove('is-drawing');
    };
  }, [drawing]);

  /* ---- Establishment markers: exact API coordinates, validated, no duplicates ---- */
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    markerByIdRef.current.clear();

    const batch = [];
    places.forEach((place) => {
      if (!isValidCoord(place.lat, place.lng) || markerByIdRef.current.has(place.id)) return;

      const marker = L.marker([place.lat, place.lng], {
        icon: DEFAULT_ICON,
        title: place.name,
        riseOnHover: true,
      })
        .bindPopup(popupHtml(place, live.current.canRoute), { maxWidth: 280, minWidth: 200 })
        .on('click', () => live.current.onSelectPlace?.(place.id));

      batch.push(marker);
      markerByIdRef.current.set(place.id, marker);
    });
    layer.addLayers(batch);
  }, [places]);

  /* ---- Selected marker styling (cherry red) ---- */
  useEffect(() => {
    markerByIdRef.current.forEach((marker, id) => {
      const selected = id === selectedId;
      marker.setIcon(selected ? SELECTED_ICON : DEFAULT_ICON);
      marker.setZIndexOffset(selected ? 1000 : 0);
    });
  }, [places, selectedId]);

  /* ---- Focus the map on the selected marker (card click, marker click, directions) ---- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const marker = markerByIdRef.current.get(selectedId);
    if (!marker) return;
    const cluster = markersLayerRef.current;

    // A marker folded into a cluster must be revealed (zoom/spiderfy) before its popup can open.
    if (cluster && cluster.getVisibleParent(marker) !== marker) {
      cluster.zoomToShowLayer(marker, () => marker.openPopup());
      return;
    }
    const latLng = marker.getLatLng();
    if (map.getZoom() < 15) map.setView(latLng, 15, { animate: true });
    else map.panTo(latLng, { animate: true });
    marker.openPopup();
  }, [selectedId]);

  /* ---- Route line ---- */
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    if (!routeLine || routeLine.length < 2) return;

    // The route card and details panel carry the information now; a tall popup would hide the route on small screens.
    map.closePopup();
    // White casing keeps the forest-green line readable over any map colour.
    L.polyline(routeLine, { color: '#ffffff', weight: 9, opacity: 0.95, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(layer);
    const line = L.polyline(routeLine, { color: FOREST, weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(layer);
    map.fitBounds(line.getBounds(), { paddingTopLeft: [50, 60], paddingBottomRight: [50, 120], animate: true });
  }, [routeLine]);

  const handleReturnToLocation = () => {
    const map = mapRef.current;
    if (map && center) {
      if (mode === 'radius' && circleRef.current) {
        map.fitBounds(circleRef.current.getBounds(), { padding: [24, 24], animate: true });
      } else {
        map.setView([center.lat, center.lng], 15, { animate: true });
      }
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
        <Icon name="crosshair" size={16} />
        <span>Center Location</span>
      </button>
      {children}
    </div>
  );
});
