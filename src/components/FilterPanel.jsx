import { useFilters } from '../lib/prefs';
import { BUDGETS, CATEGORIES, CRAVINGS, DISTANCES } from '../lib/options';
import { Chip, Select, Toggle } from './ui';
import { Icon } from './Icon';

export function FilterPanel({ compact = false }) {
  const { filters, setFilter, resetFilters } = useFilters();

  return (
    <div className={`filters ${compact ? 'filters--compact' : ''}`}>
      <div className="filters__group">
        <div className="filters__label">
          <Icon name="utensils" size={14} />
          What are you craving?
        </div>
        <div className="chip-row">
          {CRAVINGS.map((craving) => (
            <Chip key={craving.id} active={filters.craving === craving.id} onClick={() => setFilter('craving', craving.id)}>
              {craving.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="filters__grid">
        <div className="filters__group">
          <div className="filters__label">
            <Icon name="coffee" size={14} />
            Type of place
          </div>
          <Select
            aria-label="Type of place"
            value={filters.category}
            onChange={(event) => setFilter('category', event.target.value)}
          >
            {CATEGORIES.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="filters__group">
          <div className="filters__label">
            <Icon name="wallet" size={14} />
            Budget per person
          </div>
          <div className="chip-row">
            {BUDGETS.map((budget) => (
              <Chip key={budget.id} active={Number(filters.budget) === budget.value} onClick={() => setFilter('budget', budget.value)}>
                {budget.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="filters__group">
          <div className="filters__label">
            <Icon name="navigation" size={14} />
            Distance
          </div>
          <div className="chip-row">
            {DISTANCES.map((distance) => (
              <Chip
                key={distance.id}
                active={Number(filters.distanceKm) === distance.value}
                onClick={() => setFilter('distanceKm', distance.value)}
              >
                {distance.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <div className="filters__foot">
        <Toggle
          id="filter-blocked"
          checked={Boolean(filters.includeBlocked)}
          onChange={(next) => setFilter('includeBlocked', next)}
          label="Include places we said never again to"
          hint="Off by default — blocked places stay out of your recommendations."
        />
        <button type="button" className="link-btn" onClick={resetFilters}>
          <Icon name="refresh" size={14} />
          Reset filters
        </button>
      </div>

      <p className="filters__note">
        Budgets use the price level or price range Google publishes for each place. Establishments with no published price are
        still listed and marked “price not published” so you can check their menu.
      </p>
    </div>
  );
}
