import { formatDuration, formatRouteDistance } from '../lib/geo';
import { TRAVEL_PROFILES } from '../lib/options';
import { Icon } from './Icon';

/** Map overlay: loading / result / error for the current route request. */
export function RouteSummary({ route, placeName, onClear, onRetry }) {
  if (route.status === 'idle') return null;
  const profile = TRAVEL_PROFILES[route.profile];
  const icon = route.profile === 'walking' ? 'walk' : 'car';

  return (
    <div className={`route-card route-card--${route.status}`} role="status" aria-live="polite">
      {route.status === 'loading' ? (
        <>
          <span className="spinner" aria-hidden="true" />
          <div className="route-card__body">
            <strong>Finding {profile.longLabel.toLowerCase()} route…</strong>
            <span className="muted">to {placeName}</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClear}>
            Cancel
          </button>
        </>
      ) : null}

      {route.status === 'ready' ? (
        <>
          <span className="route-card__icon">
            <Icon name={icon} size={20} />
          </span>
          <div className="route-card__body">
            <div className="route-card__stats">
              <strong>{formatDuration(route.durationSeconds)}</strong>
              <span>{formatRouteDistance(route.distanceMeters)}</span>
              <span className="route-card__mode">{profile.longLabel}</span>
            </div>
            <span className="muted route-card__dest">to {placeName}</span>
          </div>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClear}>
            Clear route
          </button>
        </>
      ) : null}

      {route.status === 'error' ? (
        <>
          <span className="route-card__icon route-card__icon--error">
            <Icon name="alert" size={20} />
          </span>
          <div className="route-card__body">
            <strong>{profile.longLabel} route unavailable</strong>
            <span className="muted">{route.message}</span>
          </div>
          <div className="route-card__btns">
            {route.retryable ? (
              <button type="button" className="btn btn--outline btn--sm" onClick={onRetry}>
                Retry
              </button>
            ) : null}
            <button type="button" className="btn btn--ghost btn--sm" onClick={onClear}>
              Dismiss
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
