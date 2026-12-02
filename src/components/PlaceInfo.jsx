import { Icon } from './Icon';
import { useOpenStatus } from '../lib/useOpenStatus';

export function cuisineLabel(cuisine) {
  const text = String(cuisine).replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Split an OSM opening_hours string into readable lines without interpreting or altering it. */
export function hoursLines(openingHours) {
  return String(openingHours || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
}

function telHref(phone) {
  const first = String(phone).split(/[;,/]/)[0];
  const cleaned = first.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : null;
}

/**
 * Renders only the fields that exist in the OpenStreetMap data. Nothing is invented or padded.
 */
export function PlaceInfoRows({ place, full = false }) {
  const tel = place.phone ? telHref(place.phone) : null;
  const lines = place.openingHours ? hoursLines(place.openingHours) : [];
  const openStatus = useOpenStatus(place);

  return (
    <dl className="info-rows">
      <div className="info-row">
        <dt>
          <Icon name="mapPin" size={15} />
          <span className="sr-only">Address</span>
        </dt>
        <dd className={place.address ? '' : 'is-muted'}>{place.address || 'Address not listed in OpenStreetMap'}</dd>
      </div>

      {lines.length > 0 ? (
        <div className="info-row">
          <dt>
            <Icon name="clock" size={15} />
            <span className="sr-only">Opening hours</span>
          </dt>
          <dd>
            {openStatus ? (
              <span className={`open-status ${openStatus.open ? 'is-open' : 'is-closed'}`}>{openStatus.label}</span>
            ) : null}
            {full || lines.length === 1 ? (
              <ul className="hours-list">
                {lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <span className="clamp-1">{place.openingHours}</span>
            )}
          </dd>
        </div>
      ) : null}

      {place.phone ? (
        <div className="info-row">
          <dt>
            <Icon name="phone" size={15} />
            <span className="sr-only">Phone</span>
          </dt>
          <dd>
            {tel ? (
              <a href={tel} onClick={(e) => e.stopPropagation()}>
                {place.phone}
              </a>
            ) : (
              place.phone
            )}
          </dd>
        </div>
      ) : null}

      {place.website || place.facebook ? (
        <div className="info-row">
          <dt>
            <Icon name="globe" size={15} />
            <span className="sr-only">Website</span>
          </dt>
          <dd className="link-list">
            {place.website ? (
              <a href={place.website} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                Official website
              </a>
            ) : null}
            {place.facebook ? (
              <a href={place.facebook} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                Facebook page
              </a>
            ) : null}
          </dd>
        </div>
      ) : null}

      {place.price ? (
        <div className="info-row">
          <dt>
            <Icon name="tag" size={15} />
            <span className="sr-only">Price</span>
          </dt>
          <dd>
            <span className="info-label">Price:</span> {place.price}
          </dd>
        </div>
      ) : null}

      {place.description ? (
        <div className="info-row">
          <dt>
            <Icon name="info" size={15} />
            <span className="sr-only">Description</span>
          </dt>
          <dd className={full ? '' : 'clamp-2'}>{place.description}</dd>
        </div>
      ) : null}
    </dl>
  );
}

export function PlaceBadges({ place, max = 3 }) {
  return (
    <div className="badges">
      {place.category ? <span className="badge badge--category">{place.category}</span> : null}
      {place.cuisines.slice(0, max).map((cuisine) => (
        <span key={cuisine} className="badge badge--cuisine">
          {cuisineLabel(cuisine)}
        </span>
      ))}
    </div>
  );
}
