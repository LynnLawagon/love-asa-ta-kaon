import { GOOGLE_MAPS_API_KEY, hasGoogle } from './config';

let loaderPromise = null;

/**
 * Loads the Google Maps JavaScript API once per page.
 * Rejects with a readable message when no key is configured or the script fails.
 */
export function loadGoogleMaps() {
  if (!hasGoogle) {
    return Promise.reject(new Error('missing-key'));
  }
  if (window.google?.maps?.importLibrary) {
    return Promise.resolve(window.google.maps);
  }
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      GOOGLE_MAPS_API_KEY
    )}&libraries=marker&loading=async&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error('Google Maps loaded without the expected API.'));
    };
    script.onerror = () => {
      loaderPromise = null;
      script.remove();
      reject(
        new Error(
          'Google Maps JavaScript API could not load. Check the API key, its HTTP referrer restrictions, and that "Maps JavaScript API" is enabled.'
        )
      );
    };
    document.head.appendChild(script);
  });

  return loaderPromise;
}
