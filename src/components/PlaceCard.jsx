import { Icon } from './Icon';
import { RatingLine, VoteControl } from './ui';
import { directionsUrl, formatDistance, isPlaceOpen, placeCategory, priceInfo } from '../lib/geo';

export function PlaceCard({ place, selected = false, saved = false, blocked = false, myVote = 0, onOpen, onSave, onVote, style }) {
  const info = priceInfo(place);
  const open = isPlaceOpen(place);
  const distance = place.distanceKm;
  const openLabel = open === true ? 'Open now' : open === false ? 'Closed' : 'Hours unavailable';

  return (
    <article
      id={`place-${place.id}`}
      className={`place-card ${selected ? 'is-selected' : ''} ${blocked ? 'is-blocked' : ''}`}
      style={style}
    >
      <div className="place-card__media">
        <button type="button" className="place-card__media-btn" onClick={() => onOpen?.(place)} aria-label={`Open details for ${place.name}`}>
          {place.photoUrl ? (
            <img
              src={place.photoUrl}
              alt={`${place.name} — photo from Google`}
              loading="lazy"
              onError={(event) => {
                event.currentTarget.style.display = 'none';
                event.currentTarget.parentElement?.classList.add('has-noimg');
              }}
            />
          ) : null}
          <span className="place-card__fallback">
            <Icon name="utensils" size={24} />
            <span>Photo not available</span>
          </span>
        </button>
        <span className={`status-pill ${open === true ? 'is-open' : open === false ? 'is-closed' : 'is-unknown'}`}>
          <span className="status-pill__dot" />
          {openLabel}
        </span>
        <button
          type="button"
          className={`save-btn ${saved ? 'is-saved' : ''}`}
          onClick={() => onSave?.(place)}
          aria-label={saved ? `Remove ${place.name} from favorites` : `Save ${place.name} to favorites`}
          aria-pressed={saved}
        >
          <Icon name="heart" size={18} filled={saved} />
        </button>
      </div>

      <div className="place-card__body">
        <div className="place-card__heading">
          <h3 className="place-card__name">
            <button type="button" onClick={() => onOpen?.(place)}>
              {place.name}
            </button>
          </h3>
          {blocked ? <span className="tag tag--bad">Never again</span> : null}
        </div>

        <div className="place-card__meta">
          <RatingLine rating={place.rating} count={place.ratingCount} />
          <span className="dot" aria-hidden="true" />
          <span className="place-card__category">{placeCategory(place)}</span>
          {info.symbol ? (
            <span className="place-card__price" title={info.label}>
              {info.symbol}
            </span>
          ) : null}
        </div>

        <p className="place-card__address">
          <Icon name="mapPin" size={14} />
          <span>{place.address || 'Address not published'}</span>
        </p>

        <div className="place-card__foot">
          <span className="place-card__distance">
            {distance != null ? (
              <>
                <Icon name="navigation" size={13} />
                {formatDistance(distance)} away
              </>
            ) : (
              <span className="muted small">Distance unavailable</span>
            )}
          </span>
          <div className="place-card__actions">
            {onVote ? <VoteControl compact value={myVote} onChange={(next) => onVote(place, next)} /> : null}
            <a
              className="icon-btn"
              href={directionsUrl(place)}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open Google Maps directions to ${place.name}`}
              title="Directions"
            >
              <Icon name="map" size={16} />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PlaceCardSkeleton() {
  return (
    <div className="place-card place-card--skeleton" aria-hidden="true">
      <div className="place-card__media">
        <span className="skeleton skeleton--media" />
      </div>
      <div className="place-card__body">
        <span className="skeleton skeleton--title" />
        <span className="skeleton skeleton--line" />
        <span className="skeleton skeleton--line skeleton--short" />
      </div>
    </div>
  );
}
