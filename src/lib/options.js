export const CATEGORIES = [
  { id: 'all', label: 'All Food Places' },
  { id: 'restaurant', label: 'Restaurants' },
  { id: 'fast_food', label: 'Fast Food' },
  { id: 'cafe', label: 'Cafés' },
  { id: 'bakery', label: 'Bakeries' },
  { id: 'milk_tea', label: 'Milk Tea' },
  { id: 'dessert', label: 'Dessert Shops' },
  { id: 'pizza', label: 'Pizza' },
  { id: 'burgers', label: 'Burgers' },
  { id: 'filipino', label: 'Filipino Food' },
  { id: 'japanese', label: 'Japanese Food' },
  { id: 'korean', label: 'Korean Food' },
  { id: 'chinese', label: 'Chinese Food' },
  { id: 'seafood', label: 'Seafood' },
];

export const DISTANCES = [
  { id: '1', label: '1 km', value: 1 },
  { id: '3', label: '3 km', value: 3 },
  { id: '5', label: '5 km', value: 5 },
  { id: '10', label: '10 km', value: 10 },
  { id: '20', label: '20 km', value: 20 },
];

export const DEFAULT_FILTERS = {
  category: 'all',
  distanceKm: 5,
};

export const SEARCH_MODES = [
  { id: 'radius', label: 'Radius' },
  { id: 'area', label: 'Area' },
];

export const TRAVEL_PROFILES = {
  driving: { id: 'driving', label: 'Drive', longLabel: 'Driving' },
  walking: { id: 'walking', label: 'Walk', longLabel: 'Walking' },
};

// Rectangular search areas are capped so a single Overpass request stays reasonable.
export const MAX_AREA_SPAN_KM = 20;
export const MIN_AREA_SPAN_KM = 0.1;

// Map view used before a location is chosen (Davao City, matching the original app).
export const DEFAULT_MAP_CENTER = { lat: 7.0731, lng: 125.6128 };
