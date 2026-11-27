import { useNavigate } from 'react-router-dom';
import { Badge, Button, Modal, RatingLine, VoteControl } from './ui';
import { Icon } from './Icon';
import { directionsUrl, formatDistance, isPlaceOpen, placeCategory, priceInfo } from '../lib/geo';

export function PlaceDetails({ place, open, onClose, saved, onSave, myVote, onVote, blocked, onBlock, onUnblock, busy = false }) {
  const navigate = useNavigate();
  if (!place) return null;

  const info = priceInfo(place);
  const priceText = place.priceLabel || (info.kind !== 'unknown' ? info.label : null);
  const status = isPlaceOpen(place);
  const distance = place.distanceKm;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={place.name}
      subtitle={placeCategory(place)}
      footer={
        <>
          <a className="btn btn--primary" href={directionsUrl(place)} target="_blank" rel="noreferrer">
            <Icon name="navigation" size={16} />
            <span>Directions</span>
          </a>
          {onSave ? (
            <Button variant="secondary" icon="heart" loading={busy} onClick={() => onSave(place)}>
              {saved ? 'Saved' : 'Save to favorites'}
            </Button>
          ) : null}
          {blocked && onUnblock ? (
            <Button variant="ghost" icon="refresh" onClick={() => onUnblock(place)}>
              Allow again
            </Button>
          ) : null}
          {!blocked && onBlock ? (
            <Button variant="ghost" icon="x" onClick={() => onBlock(place)}>
              Never again
            </Button>
          ) : null}
        </>
      }
    >
      <div className="details">
        <div className="details__media">
          {place.photoUrl ? (
            <img src={place.photoUrl} alt={`${place.name} — photo from Google`} />
          ) : (
            <span className="details__fallback">
              <Icon name="utensils" size={30} />
              No photo published
            </span>
          )}
        </div>

        <div className="details__meta">
          <RatingLine rating={place.rating} count={place.ratingCount} size={16} />
          {status != null ? (
            <Badge tone={status ? 'good' : 'warn'}>{status ? 'Open now' : 'Closed right now'}</Badge>
          ) : (
            <Badge tone="neutral">Hours not published</Badge>
          )}
          {priceText ? <Badge tone="neutral" icon="wallet">{priceText}</Badge> : <Badge tone="neutral">Price not published</Badge>}
          {distance != null ? <Badge tone="neutral" icon="navigation">{formatDistance(distance)} away</Badge> : null}
          {blocked ? <Badge tone="bad">On your never-again list</Badge> : null}
        </div>

        <div className="details__row">
          <Icon name="mapPin" size={16} />
          <span>{place.address || 'Address not published by Google'}</span>
        </div>

        {place.types?.length ? (
          <div className="details__types">
            {place.types
              .filter((type) => !['point_of_interest', 'establishment', 'food'].includes(type))
              .slice(0, 6)
              .map((type) => (
                <span key={type} className="tag tag--neutral">
                  {type.replace(/_/g, ' ')}
                </span>
              ))}
          </div>
        ) : null}

        {onVote ? (
          <div className="details__vote">
            <div>
              <strong>Do we both want this?</strong>
              <p className="muted small">Votes are shared with your partner. Both yes moves it to the top of We Both Agree.</p>
            </div>
            <VoteControl value={myVote} onChange={(next) => onVote(place, next)} />
          </div>
        ) : null}

        <div className="details__journal">
          <div>
            <strong>Already eaten here?</strong>
            <p className="muted small">Log the date, ratings and photos in your shared journal.</p>
          </div>
          <Button
            variant="secondary"
            icon="bookOpen"
            onClick={() => {
              onClose?.();
              navigate('/app/journal', { state: { place } });
            }}
          >
            Add to journal
          </Button>
        </div>

        <p className="fine-print">
          Data, photos and ratings come from Google Places and may change. Confirm opening hours with the establishment before
          travelling.
        </p>
      </div>
    </Modal>
  );
}
