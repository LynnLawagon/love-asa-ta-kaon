import { useCallback, useMemo, useState } from 'react';
import { useCouple } from '../lib/couple';
import { useFilters } from '../lib/prefs';
import { usePlaceSearch } from '../lib/usePlaceSearch';
import { useToast } from '../lib/toast';
import { hasPlaces } from '../lib/config';
import { budgetFit, priceInfo } from '../lib/geo';
import { SORTS } from '../lib/options';
import { PlaceCard, PlaceCardSkeleton } from '../components/PlaceCard';
import { MapView } from '../components/MapView';
import { FilterPanel } from '../components/FilterPanel';
import { OpenStreetMapNotice } from '../components/ConfigNotice';
import { LocationBar, LocationGate } from '../components/LocationPicker';
import { PlaceDetails } from '../components/PlaceDetails';
import { Button, EmptyState, Select } from '../components/ui';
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

export default function Discover() {
  const {
    couple,
    favoriteIds,
    favoriteByPlaceId,
    blockedIds,
    blockedByPlaceId,
    addFavorite,
    removeFavorite,
    setVote,
    myVote,
    blockPlace,
    unblockPlace,
  } = useCouple();
  const { filters, setFilter, location, resetFilters } = useFilters();
  const toast = useToast();
  const { places, loading, loadingMore, error, hasMore, loadMore, reload } = usePlaceSearch(filters, location);

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [showMap, setShowMap] = useState(true);
  const [saving, setSaving] = useState(false);

  const { visible, hiddenByBudget } = useMemo(() => {
    const allowed = places.filter((place) => filters.includeBlocked || !blockedIds.has(place.id));
    if (!filters.budget) return { visible: allowed, hiddenByBudget: 0 };
    let hidden = 0;
    const kept = allowed.filter((place) => {
      const fit = budgetFit(place, filters.budget);
      if (fit === false) {
        hidden += 1;
        return false;
      }
      return true;
    });
    return { visible: kept, hiddenByBudget: hidden };
  }, [places, filters.includeBlocked, filters.budget, blockedIds]);

  const sorted = useMemo(() => {
    const list = [...visible];
    if (filters.sort === 'rating') list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    else if (filters.sort === 'price') {
      list.sort((a, b) => (priceInfo(a).mid ?? Number.POSITIVE_INFINITY) - (priceInfo(b).mid ?? Number.POSITIVE_INFINITY));
    } else list.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    return list;
  }, [visible, filters.sort]);

  const unknownPrice = useMemo(() => visible.filter((place) => priceInfo(place).kind === 'unknown').length, [visible]);
  const fitKey = useMemo(() => places.map((place) => place.id).join('|'), [places]);

  const toggleSave = useCallback(
    async (place) => {
      setSaving(true);
      try {
        const placeId = place.id || place.placeId;
        const existing = favoriteByPlaceId.get(placeId);
        if (existing) {
          await removeFavorite(existing.id);
          toast.success('Removed from your shared favorites.');
        } else {
          await addFavorite(snapshotOf(place), 'Wishlist');
          toast.success('Saved to your shared favorites.');
        }
      } catch (err) {
        toast.error(err.message);
      } finally {
        setSaving(false);
      }
    },
    [addFavorite, favoriteByPlaceId, removeFavorite, toast]
  );

  const handleVote = useCallback(
    async (place, value) => {
      try {
        await setVote(snapshotOf(place), value);
      } catch (err) {
        toast.error(err.message);
      }
    },
    [setVote, toast]
  );

  const handleBlock = useCallback(
    async (place) => {
      try {
        await blockPlace(snapshotOf(place), 'never_again');
        toast.success('Added to Never again. It will stay out of your picks.');
      } catch (err) {
        toast.error(err.message);
      }
    },
    [blockPlace, toast]
  );

  const handleUnblock = useCallback(
    async (place) => {
      const row = blockedByPlaceId.get(place.id || place.placeId);
      if (!row) return;
      try {
        await unblockPlace(row.id);
        toast.success('Allowed again.');
      } catch (err) {
        toast.error(err.message);
      }
    },
    [blockedByPlaceId, toast, unblockPlace]
  );

  const openDetails = (place) => {
    setSelectedId(place.id);
    setDetail(place);
  };

  const selectFromMap = (place) => {
    setSelectedId(place.id);
    const element = document.getElementById(`place-${place.id}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.classList.add('is-flash');
      setTimeout(() => element.classList.remove('is-flash'), 1400);
    }
  };

  const hasResults = sorted.length > 0;

  return (
    <div className="discover">
      <header className="page-head">
        <div>
          <span className="eyebrow">Discover</span>
          <h1 className="page-title">Where are we eating?</h1>
          <p className="page-sub">
            Real places around you for <strong>{couple?.name}</strong>. Filter by craving, budget and distance, then save what
            looks good.
          </p>
        </div>
        <LocationBar />
      </header>

      {!hasPlaces ? <OpenStreetMapNotice /> : null}

      {hasPlaces && !location ? <LocationGate /> : null}

      {hasPlaces && location ? (
        <>
          <FilterPanel />

          <div className="results-head">
            <div className="results-head__count">
              {loading ? (
                <span className="muted">Searching OpenStreetMap…</span>
              ) : error ? (
                <span className="muted">Search unavailable</span>
              ) : (
                <>
                  <strong>{sorted.length}</strong> {sorted.length === 1 ? 'place' : 'places'} nearby
                  {filters.budget && unknownPrice > 0 ? (
                    <span className="muted small"> · {unknownPrice} with no published price</span>
                  ) : null}
                  {hiddenByBudget > 0 ? (
                    <span className="muted small"> · {hiddenByBudget} over your budget</span>
                  ) : null}
                </>
              )}
            </div>
            <div className="results-head__actions">
              <Select
                aria-label="Sort results"
                value={filters.sort}
                onChange={(event) => setFilter('sort', event.target.value)}
                className="select--inline"
              >
                {SORTS.map((sort) => (
                  <option key={sort.id} value={sort.id}>
                    {sort.label}
                  </option>
                ))}
              </Select>
              <Button variant="secondary" size="sm" icon="map" onClick={() => setShowMap((current) => !current)}>
                {showMap ? 'Hide map' : 'Show map'}
              </Button>
            </div>
          </div>

          {error ? (
            <div className="inline-error">
              <Icon name="alert" size={20} />
              <div>
                <strong>OpenStreetMap could not complete the search</strong>
                <p>{error.message}</p>
                {error.detail ? <p className="fine-print">{error.detail}</p> : null}
              </div>
              <Button variant="secondary" size="sm" icon="refresh" onClick={reload}>
                Try again
              </Button>
            </div>
          ) : null}

          <div className={`discover__layout ${showMap ? '' : 'is-mapless'}`}>
            {showMap ? (
              <aside className="discover__map">
                <MapView
                  center={location}
                  places={sorted}
                  selectedId={selectedId}
                  onSelect={selectFromMap}
                  fitKey={fitKey}
                  height={480}
                />
                <p className="fine-print map-caption">
                  Markers use the coordinates recorded for each OpenStreetMap establishment. Click a marker to find its card.
                </p>
              </aside>
            ) : null}

            <div className="discover__results">
              {loading ? (
                <div className="place-grid">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <PlaceCardSkeleton key={index} />
                  ))}
                </div>
              ) : !hasResults && !error ? (
                <EmptyState
                  icon="search"
                  title="No places match those filters"
                  description={
                    places.length > 0
                      ? `OpenStreetMap found ${places.length} places nearby, but none fit this craving, budget and distance combination. Widen one of them and try again.`
                      : 'OpenStreetMap did not find any food places around this point for these filters. Try a wider distance, a different craving, or search another area.'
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
                  <Button variant="ghost" size="sm" icon="refresh" onClick={resetFilters}>
                    Reset filters
                  </Button>
                </EmptyState>
              ) : (
                <>
                  <div className="place-grid">
                    {sorted.map((place, index) => (
                      <PlaceCard
                        key={place.id}
                        place={place}
                        selected={selectedId === place.id}
                        saved={favoriteIds.has(place.id)}
                        blocked={blockedIds.has(place.id)}
                        myVote={myVote(place.id)}
                        onOpen={openDetails}
                        onSave={toggleSave}
                        onVote={handleVote}
                        style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                      />
                    ))}
                  </div>

                  {hasMore ? (
                    <div className="load-more">
                      <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
                        Load more places
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </>
      ) : null}

      <PlaceDetails
        open={Boolean(detail)}
        place={detail}
        onClose={() => setDetail(null)}
        saved={detail ? favoriteIds.has(detail.id) : false}
        onSave={toggleSave}
        myVote={detail ? myVote(detail.id) : 0}
        onVote={handleVote}
        blocked={detail ? blockedIds.has(detail.id) : false}
        onBlock={handleBlock}
        onUnblock={handleUnblock}
        busy={saving}
      />
    </div>
  );
}
