import { useState } from 'react';
import { useFilters } from '../lib/prefs';
import { hasGoogle } from '../lib/config';
import { resolveArea } from '../lib/places';
import { useToast } from '../lib/toast';
import { Button, Card, Input, Modal } from './ui';
import { Icon } from './Icon';

function useLocate({ onDone } = {}) {
  const { setLocation } = useFilters();
  const toast = useToast();
  const [locating, setLocating] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(null);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('This browser does not support location access. Search for your area instead.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: 'My current location',
          source: 'geo',
        });
        setLocating(false);
        toast.success('Using your current location.');
        onDone?.();
      },
      (geoError) => {
        setLocating(false);
        setError(
          geoError.code === 1
            ? 'Location permission was denied. You can search for your city or a landmark instead.'
            : 'We could not get your location. Search for your area instead.'
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  const searchArea = async (query) => {
    setSearching(true);
    setError(null);
    try {
      const area = await resolveArea(query);
      setLocation(area);
      toast.success(`Searching around ${area.label}.`);
      onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  };

  return { useMyLocation, searchArea, locating, searching, error, setError };
}

export function LocationBar() {
  const { location } = useFilters();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const locate = useLocate({ onDone: () => setOpen(false) });

  return (
    <>
      <button type="button" className="location-bar" onClick={() => setOpen(true)}>
        <span className="location-bar__icon">
          <Icon name="mapPin" size={17} />
        </span>
        <span className="location-bar__text">
          <span className="location-bar__label">Searching around</span>
          <strong>{location?.label || 'Set your location'}</strong>
        </span>
        <Icon name="chevronDown" size={16} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Where are you eating?" subtitle="We search real establishments around this point.">
        <div className="stack">
          <Button variant="secondary" block icon="navigation" loading={locate.locating} onClick={locate.useMyLocation}>
            Use my current location
          </Button>

          <div className="divider">
            <span>or search an area</span>
          </div>

          <form
            className="inline-search"
            onSubmit={(event) => {
              event.preventDefault();
              if (query.trim()) locate.searchArea(query);
            }}
          >
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cebu City, IT Park, Ayala Center…"
              aria-label="Search an area or landmark"
              disabled={!hasGoogle}
            />
            <Button type="submit" icon="search" loading={locate.searching} disabled={!hasGoogle}>
              Search
            </Button>
          </form>

          {!hasGoogle ? (
            <p className="form-error">
              <Icon name="alert" size={15} /> Area search needs the Google Places API key. Add it to .env and restart.
            </p>
          ) : null}

          {locate.error ? (
            <p className="form-error" role="alert">
              <Icon name="alert" size={15} /> {locate.error}
            </p>
          ) : null}

          {location ? (
            <p className="fine-print">
              Current point: {Number(location.lat).toFixed(4)}, {Number(location.lng).toFixed(4)}
            </p>
          ) : null}
        </div>
      </Modal>
    </>
  );
}

export function LocationGate() {
  const [query, setQuery] = useState('');
  const locate = useLocate();

  return (
    <Card className="gate">
      <span className="gate__icon">
        <Icon name="mapPin" size={26} />
      </span>
      <h2 className="display">Where are you eating tonight?</h2>
      <p>
        Allow location access and we will search real restaurants, cafés and food places around you. Prefer not to share your
        location? Search for your city or a landmark instead.
      </p>

      <div className="gate__actions">
        <Button icon="navigation" loading={locate.locating} onClick={locate.useMyLocation}>
          Use my current location
        </Button>
      </div>

      <div className="divider">
        <span>or search an area</span>
      </div>

      <form
        className="inline-search"
        onSubmit={(event) => {
          event.preventDefault();
          if (query.trim()) locate.searchArea(query);
        }}
      >
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cebu City, IT Park, Ayala Center…"
          aria-label="Search an area or landmark"
          disabled={!hasGoogle}
        />
        <Button type="submit" variant="secondary" icon="search" loading={locate.searching} disabled={!hasGoogle}>
          Search
        </Button>
      </form>

      {!hasGoogle ? (
        <p className="form-error">
          <Icon name="alert" size={15} /> Add VITE_GOOGLE_MAPS_API_KEY to .env to search real places. See the setup steps on the
          Our Space page.
        </p>
      ) : null}

      {locate.error ? (
        <p className="form-error" role="alert">
          <Icon name="alert" size={15} /> {locate.error}
        </p>
      ) : null}
    </Card>
  );
}
