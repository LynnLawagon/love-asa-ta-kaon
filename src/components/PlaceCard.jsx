import { formatDistance } from '../lib/geo';
import { TRAVEL_PROFILES } from '../lib/options';
import { Icon } from './Icon';
import { PlaceBadges, PlaceInfoRows } from './PlaceInfo';

export function PlaceCard({ place, selected = false, routeProfile = null, canRoute, onSelect, onRoute }) {
  const distanceLabel = formatDistance(place.distanceKm);

  return (
    <article
      id={`place-card-${place.id}`}
      className={`place-card${selected ? ' is-selected' : ''}`}
      onClick={() => onSelect(place.id)}
      aria-current={selected ? 'true' : undefined}
    >
      <div className="place-card__top">
        <div className="place-card__title-group">
          <h3 className="place-card__name">
            <button type="button" className="place-card__name-btn" onClick={() => onSelect(place.id)}>
              {place.name}
            </button>
          </h3>
          <PlaceBadges place={place} />
        </div>

        {distanceLabel ? (
          <span className="distance-pill" title="Straight-line distance from the selected location">
            <Icon name="navigation" size={12} />
            {distanceLabel}
          </span>
        ) : null}
      </div>

      <PlaceInfoRows place={place} />

      <div className="place-card__actions">
        {Object.values(TRAVEL_PROFILES).map((profile) => (
          <button
            key={profile.id}
            type="button"
            className={`btn btn--sm ${profile.id === 'driving' ? 'btn--primary' : 'btn--outline'}${
              routeProfile === profile.id ? ' is-routed' : ''
            }`}
            disabled={!canRoute}
            title={canRoute ? undefined : 'Set your location to get directions'}
            aria-label={`${profile.longLabel} directions to ${place.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onRoute(place, profile.id);
            }}
          >
            <Icon name={profile.id === 'driving' ? 'car' : 'walk'} size={15} />
            <span>{profile.id === 'driving' ? 'Directions' : 'Walk'}</span>
          </button>
        ))}
      </div>
    </article>
  );
}

export function PlaceCardSkeleton() {
  return (
    <div className="place-card place-card--skeleton" aria-hidden="true">
      <div className="skeleton skeleton--title" />
      <div className="skeleton skeleton--badge" />
      <div className="skeleton skeleton--line" />
      <div className="skeleton skeleton--line skeleton--short" />
      <div className="skeleton skeleton--btn" />
    </div>
  );
}
