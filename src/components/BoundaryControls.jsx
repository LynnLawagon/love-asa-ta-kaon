import { DISTANCES, MAX_AREA_SPAN_KM, SEARCH_MODES } from '../lib/options';
import { bboxSpanKm, formatDistance } from '../lib/geo';
import { Icon } from './Icon';

export function BoundaryControls({
  mode,
  onModeChange,
  radiusKm,
  onRadiusChange,
  bbox,
  drawing,
  onToggleDrawing,
  onUseMapView,
  onClearArea,
  onResetToRadius,
}) {
  const span = bbox ? bboxSpanKm(bbox) : null;

  return (
    <div className="boundary" role="group" aria-label="Search boundary">
      <div className="segmented" role="group" aria-label="Search boundary type">
        {SEARCH_MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`segmented__btn${mode === item.id ? ' is-active' : ''}`}
            aria-pressed={mode === item.id}
            onClick={() => onModeChange(item.id)}
          >
            <Icon name={item.id === 'radius' ? 'circle' : 'rectangle'} size={15} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {mode === 'radius' ? (
        <div className="boundary__row" role="group" aria-label="Search radius">
          <span className="boundary__label">Within</span>
          <div className="chip-row">
            {DISTANCES.map((dist) => (
              <button
                key={dist.id}
                type="button"
                className={`chip chip--sm${radiusKm === dist.value ? ' is-active' : ''}`}
                aria-pressed={radiusKm === dist.value}
                onClick={() => onRadiusChange(dist.value)}
              >
                {dist.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="boundary__row" role="group" aria-label="Rectangular search area">
          <div className="chip-row">
            <button
              type="button"
              className={`chip chip--sm chip--action${drawing ? ' is-active' : ''}`}
              aria-pressed={drawing}
              onClick={onToggleDrawing}
            >
              <Icon name="rectangle" size={14} />
              {drawing ? 'Cancel drawing' : bbox ? 'Draw new area' : 'Draw area'}
            </button>
            <button type="button" className="chip chip--sm chip--action" onClick={onUseMapView}>
              <Icon name="expand" size={14} />
              Use map view
            </button>
            <button type="button" className="chip chip--sm chip--action" onClick={onClearArea} disabled={!bbox}>
              <Icon name="trash" size={14} />
              Clear
            </button>
            <button type="button" className="chip chip--sm chip--action" onClick={onResetToRadius}>
              <Icon name="refresh" size={14} />
              Reset to radius
            </button>
          </div>
          <span className="boundary__hint" aria-live="polite">
            {drawing
              ? 'Click (or tap) two opposite corners on the map.'
              : span
                ? `${formatDistance(span.widthKm)} × ${formatDistance(span.heightKm)} · drag the handles to adjust`
                : `Draw a rectangle (up to ${MAX_AREA_SPAN_KM} km per side) to search inside it.`}
          </span>
        </div>
      )}
    </div>
  );
}
