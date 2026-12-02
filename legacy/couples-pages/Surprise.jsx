import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCouple } from '../lib/couple';
import { useFilters } from '../lib/prefs';
import { usePlaceSearch } from '../lib/usePlaceSearch';
import { useToast } from '../lib/toast';
import { hasPlaces } from '../lib/config';
import { budgetFit, directionsUrl, formatDistance, isPlaceOpen, placeCategory, priceInfo } from '../lib/geo';
import { budgetLabel, categoryLabel, cravingLabel } from '../lib/options';
import { FilterPanel } from '../components/FilterPanel';
import { OpenStreetMapNotice } from '../components/ConfigNotice';
import { LocationBar, LocationGate } from '../components/LocationPicker';
import { Badge, Button, Card, EmptyState, Skeleton, Toggle, VoteControl } from '../components/ui';
import { Icon } from '../components/Icon';

function snapshotOf(place) {
  const info = priceInfo(place);
  return {
    placeId: place.id,
    name: place.name,
    address: place.address || '',
    rating: place.rating ?? null,
    priceLevel: place.priceLevel ?? null,
    priceLabel: info.kind === 'unknown' ? null : info.label,
    category: place.category ?? null,
    lat: place.lat ?? null,
    lng: place.lng ?? null,
    photoUrl: place.photoUrl ?? null,
    mapsUrl: place.mapsUrl ?? null,
  };
}

export default function Surprise() {
  const {
    favoriteIds,
    favoriteByPlaceId,
    addFavorite,
    removeFavorite,
    blockedIds,
    recentPlaceIds,
    myVote,
    setVote,
  } = useCouple();
  const { filters, setFilter, location } = useFilters();
  const toast = useToast();
  const { places, loading, error, reload } = usePlaceSearch(filters, location);

  const [pick, setPick] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [saving, setSaving] = useState(false);

  const pool = useMemo(
    () =>
      places.filter((place) => {
        if (!filters.includeBlocked && blockedIds.has(place.id)) return false;
        if (filters.avoidRecent && recentPlaceIds.has(place.id)) return false;
        if (budgetFit(place, filters.budget) === false) return false;
        return true;
      }),
    [places, filters.includeBlocked, filters.avoidRecent, filters.budget, blockedIds, recentPlaceIds]
  );

  const excluded = useMemo(() => {
    const blocked = places.filter((place) => blockedIds.has(place.id)).length;
    const recent = places.filter((place) => recentPlaceIds.has(place.id)).length;
    return { blocked, recent };
  }, [places, blockedIds, recentPlaceIds]);

  useEffect(() => {
    if (!pool.length) {
      setPick(null);
      return;
    }
    setPick((current) => (current && pool.some((place) => place.id === current.id) ? current : pool[Math.floor(Math.random() * pool.length)]));
  }, [pool]);

  const pickAgain = useCallback(() => {
    if (!pool.length) return;
    const options = pool.filter((place) => place.id !== pick?.id);
    const next = options.length ? options[Math.floor(Math.random() * options.length)] : pool[0];
    setPick(next);
  }, [pool, pick?.id]);

  const toggleSave = async () => {
    if (!pick) return;
    setSaving(true);
    try {
      const existing = favoriteByPlaceId.get(pick.id);
      if (existing) {
        await removeFavorite(existing.id);
        toast.success('Removed from your shared favorites.');
      } else {
        await addFavorite(snapshotOf(pick), 'Wishlist');
        toast.success('Saved. Now go eat.');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const vote = async (value) => {
    if (!pick) return;
    try {
      await setVote(snapshotOf(pick), value);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const info = pick ? priceInfo(pick) : null;
  const open = pick ? isPlaceOpen(pick) : null;

  return (
    <div className="surprise">
      <header className="page-head">
        <div>
          <span className="eyebrow">Surprise us</span>
          <h1 className="page-title">Let the app decide.</h1>
          <p className="page-sub">One random pick from real places that fit your filters. No more “ikaw bahala”.</p>
        </div>
        <LocationBar />
      </header>

      {!hasPlaces ? <OpenStreetMapNotice /> : null}

      {hasPlaces && !location ? <LocationGate /> : null}

      {hasPlaces && location ? (
        <>
          <Card className="surprise__prefs">
            <div className="surprise__prefs-row">
              <div className="surprise__chips">
                <Badge tone="sage" icon="utensils">{cravingLabel(filters.craving)}</Badge>
                <Badge tone="neutral" icon="coffee">{categoryLabel(filters.category)}</Badge>
                <Badge tone="neutral" icon="wallet">{budgetLabel(filters.budget)}</Badge>
                <Badge tone="neutral" icon="navigation">Within {filters.distanceKm} km</Badge>
              </div>
              <Button variant="ghost" size="sm" icon="sliders" onClick={() => setShowFilters((current) => !current)}>
                {showFilters ? 'Hide filters' : 'Adjust filters'}
              </Button>
            </div>
            {showFilters ? (
              <div className="surprise__filters">
                <FilterPanel compact />
              </div>
            ) : null}
            <div className="surprise__toggles">
              <Toggle
                id="surprise-recent"
                checked={Boolean(filters.avoidRecent)}
                onChange={(next) => setFilter('avoidRecent', next)}
                label="Skip places we visited in the last 14 days"
                hint="Keeps your picks fresh."
              />
            </div>
          </Card>

          {error ? (
            <div className="inline-error">
              <Icon name="alert" size={20} />
              <div>
                <strong>OpenStreetMap could not complete the search</strong>
                <p>{error.message}</p>
              </div>
              <Button variant="secondary" size="sm" icon="refresh" onClick={reload}>
                Try again
              </Button>
            </div>
          ) : null}

          {loading ? (
            <Card className="surprise__card">
              <Skeleton className="skeleton--hero" />
              <div className="surprise__card-body">
                <Skeleton className="skeleton--title" />
                <Skeleton className="skeleton--line" />
                <Skeleton className="skeleton--line skeleton--short" />
              </div>
            </Card>
          ) : !pick ? (
            <EmptyState
              icon="dice"
              title="No matching places to pick from"
              description={
                places.length === 0
                  ? 'OpenStreetMap found no food places around this point with these filters. Widen the distance or pick another area.'
                  : `We found ${places.length} nearby places, but every one was excluded by your budget, distance or never-again list. Loosen one filter and try again.`
              }
            >
              {Number(filters.distanceKm) < 20 ? (
                <Button variant="secondary" size="sm" onClick={() => setFilter('distanceKm', 20)}>
                  Widen to 20 km
                </Button>
              ) : null}
              {filters.budget ? (
                <Button variant="secondary" size="sm" onClick={() => setFilter('budget', 0)}>
                  Remove budget limit
                </Button>
              ) : null}
              {filters.avoidRecent && excluded.recent > 0 ? (
                <Button variant="secondary" size="sm" onClick={() => setFilter('avoidRecent', false)}>
                  Include recently visited
                </Button>
              ) : null}
              {!filters.includeBlocked && excluded.blocked > 0 ? (
                <Button variant="secondary" size="sm" onClick={() => setFilter('includeBlocked', true)}>
                  Include blocked places
                </Button>
              ) : null}
              <Button variant="ghost" size="sm" icon="refresh" onClick={reload}>
                Search again
              </Button>
            </EmptyState>
          ) : (
            <>
              <Card className="surprise__card">
                <div className="surprise__media">
                  {pick.photoUrl ? (
                    <img src={pick.photoUrl} alt={`${pick.name} — photo`} />
                  ) : (
                    <span className="surprise__fallback">
                      <Icon name="utensils" size={34} />
                      No photo published
                    </span>
                  )}
                  <span className="surprise__badge">
                    <Icon name="dice" size={14} /> Tonight’s pick
                  </span>
                </div>

                <div className="surprise__card-body">
                  <span className="eyebrow">How about…</span>
                  <h2 className="surprise__name">{pick.name}</h2>

                  <div className="surprise__meta">
                    {pick.rating != null ? (
                      <span className="rating-line">
                        <Icon name="star" size={16} filled />
                        <strong>{Number(pick.rating).toFixed(1)}</strong>
                        {pick.ratingCount ? <span className="muted small">({pick.ratingCount})</span> : null}
                      </span>
                    ) : (
                      <span className="muted small">No rating data available</span>
                    )}
                    <span className="dot" />
                    <span>{placeCategory(pick)}</span>
                    {info.kind !== 'unknown' ? (
                      <>
                        <span className="dot" />
                        <span title={info.label}>{info.symbol}</span>
                      </>
                    ) : (
                      <>
                        <span className="dot" />
                        <span className="muted small">Price not published</span>
                      </>
                    )}
                  </div>

                  <p className="surprise__address">
                    <Icon name="mapPin" size={15} />
                    {pick.address || 'Address not published'}
                  </p>

                  <div className="surprise__badges">
                    {open === true ? <Badge tone="good">Open now</Badge> : null}
                    {open === false ? <Badge tone="warn">Closed right now</Badge> : null}
                    {open == null ? <Badge tone="neutral">Hours not published</Badge> : null}
                    <Badge tone="neutral" icon="navigation">{formatDistance(pick.distanceKm)} away</Badge>
                    {favoriteIds.has(pick.id) ? <Badge tone="sage" icon="heart">Saved</Badge> : null}
                  </div>

                  {info.kind !== 'unknown' ? <p className="fine-print">{info.label}</p> : null}

                  <div className="surprise__actions">
                    <Button icon="dice" onClick={pickAgain}>
                      Pick again
                    </Button>
                    <a className="btn btn--primary" href={directionsUrl(pick)} target="_blank" rel="noreferrer">
                      <Icon name="navigation" size={16} />
                      <span>Let’s go!</span>
                    </a>
                    <Button
                      variant="secondary"
                      icon="heart"
                      loading={saving}
                      onClick={toggleSave}
                    >
                      {favoriteIds.has(pick.id) ? 'Saved' : 'Save'}
                    </Button>
                  </div>

                  <div className="surprise__vote">
                    <span className="muted small">Would you both eat here?</span>
                    <VoteControl value={myVote(pick.id)} onChange={vote} />
                  </div>
                </div>
              </Card>

              <div className="surprise__foot">
                <p>
                  <Icon name="info" size={14} />
                  {pool.length} {pool.length === 1 ? 'place fits' : 'places fit'} your filters.
                  {!filters.includeBlocked && excluded.blocked > 0 ? ` ${excluded.blocked} blocked place${excluded.blocked === 1 ? '' : 's'} skipped.` : ''}
                  {filters.avoidRecent && excluded.recent > 0 ? ` ${excluded.recent} recently visited skipped.` : ''}
                </p>
              </div>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
