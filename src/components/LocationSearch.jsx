import { useState } from 'react';
import { searchLocations } from '../lib/places';
import { Icon } from './Icon';

export function LocationSearch({ location, onSelectLocation, onUseCurrentLocation, locating }) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(null);

  const handleSearch = async (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearching(true);
    setError(null);
    try {
      const results = await searchLocations(trimmed);
      setSuggestions(results);
      if (results.length === 1) {
        onSelectLocation(results[0]);
        setSuggestions([]);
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
    <div className="search-box">
      <form className="search-form" onSubmit={handleSearch} role="search">
        <div className="search-input-wrap">
          <Icon name="search" size={17} className="search-input-icon" />
          <input
            type="text"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city, municipality, barangay, street, or landmark…"
            aria-label="Search location"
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
          className="btn btn--secondary"
          onClick={onUseCurrentLocation}
          disabled={locating}
          title="Use my current GPS location"
        >
          <Icon name="crosshair" size={16} />
          <span>{locating ? 'Locating…' : 'My Location'}</span>
        </button>
      </form>

      {location ? (
        <div className="active-location">
          <Icon name="mapPin" size={14} />
          <span>
            Searching near <strong>{location.label}</strong>
          </span>
        </div>
      ) : null}

      {error ? (
        <p className="search-feedback search-feedback--error" role="alert">
          <Icon name="alert" size={15} />
          <span>{error}</span>
        </p>
      ) : null}

      {suggestions.length > 1 ? (
        <ul className="suggestions-list" role="listbox" aria-label="Matching locations">
          {suggestions.map((item) => (
            <li key={item.id}>
              <button type="button" className="suggestion-item" onClick={() => handlePickSuggestion(item)}>
                <Icon name="mapPin" size={15} />
                <div className="suggestion-item__text">
                  <strong>{item.label}</strong>
                  <span>{item.fullLabel}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}