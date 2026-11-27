import { useEffect, useRef, useState } from 'react';
import { searchLocations } from '../lib/places';
import { Icon } from './Icon';

export function LocationSearch({ location, onSelectLocation, onUseCurrentLocation, locating }) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(null);
  const wrapRef = useRef(null);

  // Close the suggestion list on outside click or Escape.
  useEffect(() => {
    const close = (event) => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'mousedown' && wrapRef.current?.contains(event.target)) return;
      setSuggestions([]);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  const handleSearch = async (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearching(true);
    setError(null);
    try {
      const results = await searchLocations(trimmed);
      if (results.length === 1) {
        const only = results[0];
        onSelectLocation({
          lat: only.lat,
          lng: only.lng,
          label: only.fullLabel,
          shortLabel: only.label,
          source: 'search',
        });
        setSuggestions([]);
      } else {
        setSuggestions(results);
      }
    } catch (err) {
      setError(err.message);
      setSuggestions([]);
    } finally {
      setSearching(false);
    }
  };

  const handlePickSuggestion = (item) => {
    onSelectLocation({
      lat: item.lat,
      lng: item.lng,
      label: item.fullLabel,
      shortLabel: item.label,
      source: 'search',
    });
    setQuery(item.label);
    setSuggestions([]);
    setError(null);
  };

  return (
    <div className="search-box" ref={wrapRef}>
      <form className="search-form" onSubmit={handleSearch} role="search">
        <div className="search-input-wrap">
          <Icon name="search" size={17} className="search-input-icon" />
          <input
            type="text"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a city, barangay, street, or landmark…"
            aria-label="Search location"
            autoComplete="off"
          />
          {query ? (
            <button
              type="button"
              className="search-clear"
              onClick={() => {
                setQuery('');
                setSuggestions([]);
                setError(null);
              }}
              aria-label="Clear search"
            >
              <Icon name="x" size={15} />
            </button>
          ) : null}
        </div>

        <button type="submit" className="btn btn--primary" disabled={searching || !query.trim()}>
          {searching ? 'Searching…' : 'Search'}
        </button>

        <button
          type="button"
          className="btn btn--ghost-light"
          onClick={onUseCurrentLocation}
          disabled={locating}
          title="Use my current GPS location"
        >
          <Icon name="crosshair" size={16} />
          <span className="btn__label">{locating ? 'Locating…' : 'My Location'}</span>
        </button>
      </form>

      {error ? (
        <p className="search-feedback" role="alert">
          <Icon name="alert" size={15} />
          <span>{error}</span>
        </p>
      ) : null}

      {suggestions.length > 1 ? (
        <ul className="suggestions-list" aria-label="Matching locations">
          {suggestions.map((item) => (
            <li key={item.id}>
              <button type="button" className="suggestion-item" onClick={() => handlePickSuggestion(item)}>
                <Icon name="mapPin" size={15} />
                <span className="suggestion-item__text">
                  <strong>{item.label}</strong>
                  <span>{item.fullLabel}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {location && !error && suggestions.length <= 1 ? (
        <span className="sr-only" role="status">
          Searching near {location.label}
        </span>
      ) : null}
    </div>
  );
}
