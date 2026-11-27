import { Icon } from './Icon';
import { hasGoogle, isLocalMode } from '../lib/config';

export function GoogleApiNotice() {
  return (
    <div className="notice-card">
      <span className="notice-card__icon">
        <Icon name="map" size={22} />
      </span>
      <div className="notice-card__body">
        <h3>Connect Google Maps to see real places</h3>
        <p>
          This app never invents restaurants. Nearby establishments, photos, ratings and opening hours come straight from Google
          Places — so it needs your own Google Maps Platform key.
        </p>
        <ol className="notice-card__steps">
          <li>
            Create a key in <strong>Google Cloud Console → Google Maps Platform → Credentials</strong>.
          </li>
          <li>
            Enable <strong>Maps JavaScript API</strong> and <strong>Places API (New)</strong> for the project.
          </li>
          <li>
            Add it to <code>.env</code> and restart the dev server:
            <pre>{`VITE_GOOGLE_MAPS_API_KEY=your-key\nVITE_GOOGLE_MAPS_MAP_ID=DEMO_MAP_ID`}</pre>
          </li>
          <li>
            Restrict the key to your site's HTTP referrers and to those two APIs. Browser keys are always visible, so
            restrictions are the protection.
          </li>
        </ol>
        <div className="notice-card__links">
          <a href="https://console.cloud.google.com/google/maps-apis/credentials" target="_blank" rel="noreferrer">
            Open Google Cloud credentials <Icon name="externalLink" size={13} />
          </a>
          <a
            href="https://developers.google.com/maps/documentation/places/web-service/op-overview"
            target="_blank"
            rel="noreferrer"
          >
            Places API (New) docs <Icon name="externalLink" size={13} />
          </a>
        </div>
      </div>
    </div>
  );
}

export function LocalModeNotice() {
  if (!isLocalMode) return null;
  return (
    <div className="mode-banner">
      <Icon name="info" size={15} />
      <p>
        <strong>Local preview mode.</strong> Accounts, favorites and journal entries are stored only in this browser. Add{' '}
        <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to share a real couple space across devices.
      </p>
    </div>
  );
}

export function SetupChecklist() {
  return (
    <div className="setup-list">
      <div className={`setup-item ${hasGoogle ? 'is-done' : ''}`}>
        <span className="setup-item__dot">
          <Icon name={hasGoogle ? 'check' : 'map'} size={14} />
        </span>
        <div>
          <strong>Google Maps + Places API (New)</strong>
          <p>{hasGoogle ? 'Key detected. Real nearby places and the live map are enabled.' : 'Add VITE_GOOGLE_MAPS_API_KEY to .env to browse real establishments.'}</p>
        </div>
      </div>
      <div className={`setup-item ${!isLocalMode ? 'is-done' : ''}`}>
        <span className="setup-item__dot">
          <Icon name={!isLocalMode ? 'check' : 'users'} size={14} />
        </span>
        <div>
          <strong>Supabase accounts & shared couple space</strong>
          <p>
            {!isLocalMode
              ? 'Supabase is connected. Run supabase/schema.sql once to create the tables and access rules.'
              : 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then run supabase/schema.sql in the Supabase SQL editor.'}
          </p>
        </div>
      </div>
    </div>
  );
}
