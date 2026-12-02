import { formatDistance, googleMapsUrl, osmDirectionsUrl, wazeUrl } from '../lib/geo';
import { TRAVEL_PROFILES } from '../lib/options';
import { Icon } from './Icon';
import { PlaceBadges, PlaceInfoRows } from './PlaceInfo';

export function PlaceDetails({ place, origin, route, canRoute, onRoute, onClearRoute, onClose }) {
  const distanceLabel = formatDistance(place.distanceKm);
  const routedHere = route.placeId === place.id && route.status !== 'idle';

  return (
    <section className="details" aria-label={`Details for ${place.name}`}>
      <div className="details__head">
        <div className="details__title">
          <span className="eyebrow">Selected</span>
          <h2>{place.name}</h2>
          <PlaceBadges place={place} max={5} />
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
          <Icon name="x" size={18} />
        </button>
      </div>

      {distanceLabel ? (
        <p className="details__distance">
          <Icon name="navigation" size={14} />
          <strong>{distanceLabel}</strong> from {origin ? 'your selected location' : 'the selected location'}
          <span className="muted"> (straight line)</span>
        </p>
      ) : null}

      <PlaceInfoRows place={place} full />

      <div className="details__actions">
        {Object.values(TRAVEL_PROFILES).map((profile) => {
          const active = routedHere && route.profile === profile.id && route.status !== 'error';
          return (
            <button
              key={profile.id}
              type="button"
              className={`btn ${active ? 'btn--primary' : 'btn--outline'}`}
              disabled={!canRoute || (routedHere && route.status === 'loading')}
              aria-pressed={active}
              onClick={() => onRoute(place, profile.id)}
            >
              <Icon name={profile.id === 'driving' ? 'car' : 'walk'} size={16} />
              <span>{profile.id === 'driving' ? 'Drive there' : 'Walk there'}</span>
            </button>
          );
        })}
        {routedHere ? (
          <button type="button" className="btn btn--ghost" onClick={onClearRoute}>
            Clear route
          </button>
        ) : null}
      </div>
      {!canRoute ? <p className="details__note">Set your starting location (My Location or search) to get directions.</p> : null}

      <div className="details__links">
        <a href={googleMapsUrl(place, origin, route.placeId === place.id ? route.profile : 'driving')} target="_blank" rel="noopener noreferrer">
          <Icon name="externalLink" size={14} />
          Open in Google Maps
        </a>
        <a href={wazeUrl(place)} target="_blank" rel="noopener noreferrer">
          <Icon name="externalLink" size={14} />
          Open in Waze
        </a>
        <a href={osmDirectionsUrl(place, origin, 'driving')} target="_blank" rel="noopener noreferrer">
          <Icon name="externalLink" size={14} />
          Directions on openstreetmap.org
        </a>
        <a href={place.osmUrl} target="_blank" rel="noopener noreferrer">
          <Icon name="externalLink" size={14} />
          View OSM record
        </a>
      </div>
    </section>
  );
}
