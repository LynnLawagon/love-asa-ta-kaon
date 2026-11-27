import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCouple } from '../lib/couple';
import { useToast } from '../lib/toast';
import { COLLECTIONS } from '../lib/options';
import { directionsUrl } from '../lib/geo';
import { Badge, Button, Chip, EmptyState, Modal, RatingLine, Select } from '../components/ui';
import { Icon } from '../components/Icon';
import { PlaceDetails } from '../components/PlaceDetails';

function asPlace(favorite) {
  return {
    id: favorite.placeId,
    name: favorite.name,
    address: favorite.address,
    rating: favorite.rating,
    priceLabel: favorite.priceLabel,
    category: favorite.category,
    lat: favorite.lat,
    lng: favorite.lng,
    photoUrl: favorite.photoUrl,
    mapsUrl: favorite.mapsUrl,
    types: [],
  };
}

function FavoriteCard({ favorite, onOpen, onRemove, onMove, onBlock, blocked, busy }) {
  return (
    <article className="fav-card">
      <button type="button" className="fav-card__media" onClick={() => onOpen(favorite)} aria-label={`Open ${favorite.name}`}>
        {favorite.photoUrl ? (
          <img src={favorite.photoUrl} alt={`${favorite.name} — photo from Google`} loading="lazy" />
        ) : (
          <span className="fav-card__fallback">
            <Icon name="utensils" size={22} />
          </span>
        )}
      </button>

      <div className="fav-card__body">
        <div className="fav-card__head">
          <h3>
            <button type="button" onClick={() => onOpen(favorite)}>
              {favorite.name}
            </button>
          </h3>
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            onClick={() => onRemove(favorite)}
            aria-label={`Remove ${favorite.name} from favorites`}
            title="Remove"
            disabled={busy}
          >
            <Icon name="trash" size={16} />
          </button>
        </div>

        <div className="fav-card__meta">
          <RatingLine rating={favorite.rating} />
          {favorite.priceLabel ? <span className="muted small">· {favorite.priceLabel}</span> : null}
        </div>

        <p className="fav-card__address">
          <Icon name="mapPin" size={13} />
          {favorite.address || 'Address not published'}
        </p>

        <div className="fav-card__tags">
          <Badge tone="sage" icon="heart">
            Saved by {favorite.savedByName}
          </Badge>
          {blocked ? <Badge tone="bad">Never again</Badge> : null}
        </div>

        <div className="fav-card__foot">
          <Select
            aria-label={`Collection for ${favorite.name}`}
            value={favorite.collection || 'Wishlist'}
            onChange={(event) => onMove(favorite, event.target.value)}
            className="select--sm"
          >
            {[...new Set([...(favorite.collection ? [favorite.collection] : []), ...COLLECTIONS])].map((collection) => (
              <option key={collection} value={collection}>
                {collection}
              </option>
            ))}
          </Select>
          <div className="fav-card__actions">
            <a
              className="icon-btn"
              href={directionsUrl({ ...asPlace(favorite) })}
              target="_blank"
              rel="noreferrer"
              aria-label={`Directions to ${favorite.name}`}
              title="Directions"
            >
              <Icon name="navigation" size={16} />
            </a>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onBlock(favorite)}
              aria-label={blocked ? `Allow ${favorite.name} again` : `Mark ${favorite.name} never again`}
              title={blocked ? 'Allow again' : 'Never again'}
            >
              <Icon name={blocked ? 'refresh' : 'x'} size={16} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function Favorites() {
  const {
    favorites,
    blockedIds,
    blockedByPlaceId,
    removeFavorite,
    moveFavorite,
    blockPlace,
    unblockPlace,
    busy,
  } = useCouple();
  const toast = useToast();
  const [collection, setCollection] = useState('All');
  const [detail, setDetail] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);

  const collections = useMemo(() => {
    const present = new Set(favorites.map((favorite) => favorite.collection || 'Wishlist'));
    return ['All', ...COLLECTIONS.filter((item) => present.has(item)), ...[...present].filter((item) => !COLLECTIONS.includes(item))];
  }, [favorites]);

  const visible = useMemo(
    () => (collection === 'All' ? favorites : favorites.filter((favorite) => (favorite.collection || 'Wishlist') === collection)),
    [favorites, collection]
  );

  const grouped = useMemo(() => {
    const groups = new Map();
    visible.forEach((favorite) => {
      const key = favorite.collection || 'Wishlist';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(favorite);
    });
    return [...groups.entries()];
  }, [visible]);

  const handleRemove = async () => {
    if (!removeTarget) return;
    try {
      await removeFavorite(removeTarget.id);
      toast.success('Removed from favorites.');
      setRemoveTarget(null);
      if (detail?.id === removeTarget.placeId) setDetail(null);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleMove = async (favorite, nextCollection) => {
    try {
      await moveFavorite(favorite.id, nextCollection);
      toast.success(`Moved to ${nextCollection}.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleBlock = async (favorite) => {
    const blocked = blockedByPlaceId.get(favorite.placeId);
    try {
      if (blocked) {
        await unblockPlace(blocked.id);
        toast.success('Allowed again.');
      } else {
        await blockPlace(asPlace(favorite), 'never_again');
        toast.success('Added to Never again.');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  const detailFavorite = detail ? favorites.find((favorite) => favorite.placeId === detail.id) : null;

  return (
    <div className="favorites">
      <header className="page-head">
        <div>
          <span className="eyebrow">Our favorites</span>
          <h1 className="page-title">Places we want to try.</h1>
          <p className="page-sub">A shared wishlist, organised into collections. Either of you can save or remove a place.</p>
        </div>
        <Link to="/app/discover" className="btn btn--primary">
          <Icon name="compass" size={16} />
          <span>Find more places</span>
        </Link>
      </header>

      {favorites.length === 0 ? (
        <EmptyState
          icon="heart"
          title="Nothing saved yet"
          description="Tap the heart on any place in Discover, or save tonight's Surprise pick. It appears here for both of you."
        >
          <Link to="/app/discover" className="btn btn--primary">
            <Icon name="compass" size={16} />
            <span>Browse places nearby</span>
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="chip-row chip-row--scroll">
            {collections.map((item) => (
              <Chip key={item} active={collection === item} onClick={() => setCollection(item)}>
                {item}
                <span className="chip__count">
                  {item === 'All' ? favorites.length : favorites.filter((f) => (f.collection || 'Wishlist') === item).length}
                </span>
              </Chip>
            ))}
          </div>

          {visible.length === 0 ? (
            <EmptyState icon="heart" title="Nothing in this collection" description="Move a saved place here from its collection menu." />
          ) : (
            grouped.map(([groupName, items]) => (
              <section className="fav-group" key={groupName}>
                <div className="fav-group__head">
                  <h2>{groupName}</h2>
                  <span className="muted small">{items.length}</span>
                </div>
                <div className="fav-grid">
                  {items.map((favorite) => (
                    <FavoriteCard
                      key={favorite.id}
                      favorite={favorite}
                      onOpen={() => setDetail(asPlace(favorite))}
                      onRemove={setRemoveTarget}
                      onMove={handleMove}
                      onBlock={handleBlock}
                      blocked={blockedIds.has(favorite.placeId)}
                      busy={busy}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </>
      )}

      <Modal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remove this favorite?"
        subtitle={removeTarget ? `${removeTarget.name} will disappear from both of your lists.` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRemoveTarget(null)}>
              Keep it
            </Button>
            <Button variant="danger" icon="trash" onClick={handleRemove}>
              Remove
            </Button>
          </>
        }
      >
        <p className="muted">You can always save it again from Discover.</p>
      </Modal>

      <PlaceDetails
        open={Boolean(detail)}
        place={detail}
        onClose={() => setDetail(null)}
        saved={Boolean(detailFavorite)}
        onSave={() => (detailFavorite ? setRemoveTarget(detailFavorite) : null)}
        myVote={0}
        blocked={detail ? blockedIds.has(detail.id) : false}
        onBlock={(place) => handleBlock({ ...place, placeId: place.id })}
        onUnblock={() => {
          const row = detail ? blockedByPlaceId.get(detail.id) : null;
          if (row) unblockPlace(row.id).then(() => toast.success('Allowed again.')).catch((err) => toast.error(err.message));
        }}
      />
    </div>
  );
}
