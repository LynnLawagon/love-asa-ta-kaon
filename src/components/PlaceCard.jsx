import { formatDistance, osmDirectionsUrl } from '../lib/geo';
import { Icon } from './Icon';

export function PlaceCard({ place, selected = false, origin, onSelect }) {
  const distanceLabel = formatDistance(place.distanceKm);
  const directionsHref = osmDirectionsUrl(place, origin);

  return (
    <article
      id={`place-card-${place.id}`}
      className={`place-card${selected ? ' is-selected' : ''}`}
      onClick={() => onSelect(place.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(place.id);
        }
      }}
    >
      <div className="place-card__top">
        <div className="place-card__title-group">
          <h3 className="place-card__name">{place.name}</h3>
          <div className="place-card__badges">
            {place.category ? <span className="badge badge--category">{place.category}</span> : null}
            {place.cuisines.slice(0, 2).map((cuisine) => (
              <span key={cuisine} className="badge badge--cuisine">
                {cuisine.replace(/_/g, ' ')}
              </span>
            ))}
          </div>
        </div>

        {distanceLabel ? (
          <span className="place-card__distance" title="Straight-line distance from selected location">
            <Icon name="navigation" size={12} />
            {distanceLabel}
          </span>
        ) : null}
      </div>

      <div className="place-card__details">
        <p className="place-card__row">
          <Icon name="mapPin" size={14} />
          <span>{place.address || 'Address not listed in OpenStreetMap'}</span>
        </p>

        {place.openingHours ? (
          <p className="place-card__row">
            <Icon name="clock" size={14} />
            <span>{place.openingHours}</span>
          </p>
        ) : null}

        {place.phone ? (
          <p className="place-card__row">
            <Icon name="phone" size={14} />
            <span>{place.phone}</span>
          </p>
        ) : null}

        {place.website ? (
          <p className="place-card__row">
            <Icon name="globe" size={14} />
            <a
              href={place.website.startsWith('http') ? place.website : `https://${place.website}`}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              Website
            </a>
          </p>
        ) : null}
      </div>

      <div className="place-card__actions">
        <a
          href={directionsHref}
          target="_blank"
          rel="noreferrer"
          className="btn btn--primary btn--sm"
          onClick={(e) => e.stopPropagation()}
          aria-label={`Get directions to ${place.name}`}
        >
          <Icon name="externalLink" size={14} />
          <span>Directions</span>
        </a>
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
      <div className="skeleton skeleton--btn" />
    </div>
  );
}