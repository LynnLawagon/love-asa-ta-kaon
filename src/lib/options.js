/**
 * Filter vocabulary for the app. `query` values are used with Google Text Search
 * (New); `types` values are used with Nearby Search (New). Both are real Google
 * Places types / search strings — nothing here is demo restaurant data.
 */

export const CRAVINGS = [
  { id: 'any', label: 'Any food', query: '' },
  { id: 'filipino', label: 'Filipino', query: 'filipino food' },
  { id: 'japanese', label: 'Japanese', query: 'japanese restaurant' },
  { id: 'korean', label: 'Korean', query: 'korean restaurant' },
  { id: 'chinese', label: 'Chinese', query: 'chinese restaurant' },
  { id: 'italian', label: 'Italian', query: 'italian restaurant' },
  { id: 'american', label: 'American', query: 'american restaurant' },
  { id: 'seafood', label: 'Seafood', query: 'seafood restaurant' },
  { id: 'pizza', label: 'Pizza', query: 'pizza' },
  { id: 'burgers', label: 'Burgers', query: 'burger' },
  { id: 'ramen', label: 'Ramen', query: 'ramen' },
  { id: 'milk_tea', label: 'Milk tea', query: 'milk tea' },
  { id: 'desserts', label: 'Desserts', query: 'dessert' },
];

export const CATEGORIES = [
  {
    id: 'all',
    label: 'All food places',
    query: '',
    types: [
      'restaurant',
      'cafe',
      'coffee_shop',
      'fast_food_restaurant',
      'bakery',
      'dessert_shop',
      'ice_cream_shop',
      'tea_house',
      'meal_takeaway',
      'buffet_restaurant',
    ],
  },
  { id: 'restaurant', label: 'Restaurants', query: '', types: ['restaurant'] },
  { id: 'fast_food', label: 'Fast food', query: '', types: ['fast_food_restaurant', 'meal_takeaway'] },
  { id: 'cafe', label: 'Cafés & coffee', query: '', types: ['cafe', 'coffee_shop'] },
  { id: 'milk_tea', label: 'Milk tea', query: 'milk tea shop', types: [] },
  { id: 'dessert', label: 'Desserts', query: '', types: ['dessert_shop', 'ice_cream_shop'] },
  { id: 'buffet', label: 'Buffets', query: '', types: ['buffet_restaurant'] },
  { id: 'samgyupsal', label: 'Samgyupsal', query: 'samgyupsal korean bbq', types: [] },
  { id: 'street_food', label: 'Street food', query: 'street food', types: [] },
  { id: 'bakery', label: 'Bakeries', query: '', types: ['bakery'] },
];

export const BUDGETS = [
  { id: 'any', label: 'No limit', value: 0 },
  { id: '150', label: 'Below ₱150', value: 150 },
  { id: '300', label: 'Below ₱300', value: 300 },
  { id: '500', label: 'Below ₱500', value: 500 },
  { id: '800', label: 'Below ₱800', value: 800 },
  { id: '1200', label: 'Below ₱1,200', value: 1200 },
];

export const DISTANCES = [
  { id: '3', label: 'Within 3 km', value: 3 },
  { id: '5', label: 'Within 5 km', value: 5 },
  { id: '10', label: 'Within 10 km', value: 10 },
  { id: '20', label: 'Within 20 km', value: 20 },
];

export const SORTS = [
  { id: 'distance', label: 'Closest first' },
  { id: 'rating', label: 'Best rated' },
  { id: 'price', label: 'Most affordable' },
];

export const COLLECTIONS = ['Wishlist', 'Date night', 'Quick bites', 'Cafés & desserts', 'Special occasion'];

export const VERDICTS = [
  { id: 'again', label: 'Would visit again', tone: 'good' },
  { id: 'pricey', label: 'Not worth the price', tone: 'warn' },
  { id: 'bad', label: 'Bad experience', tone: 'bad' },
  { id: 'not_our_type', label: 'Not our type', tone: 'warn' },
  { id: 'never_again', label: 'Never again', tone: 'bad' },
];

export const NEVER_AGAIN_VERDICTS = ['pricey', 'bad', 'not_our_type', 'never_again'];

export const DEFAULT_FILTERS = {
  craving: 'any',
  category: 'all',
  budget: 0,
  distanceKm: 5,
  includeBlocked: false,
  avoidRecent: true,
  sort: 'distance',
};

export function cravingLabel(id) {
  return CRAVINGS.find((c) => c.id === id)?.label ?? 'Any food';
}

export function categoryLabel(id) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? 'All food places';
}

export function budgetLabel(value) {
  return BUDGETS.find((b) => b.value === Number(value))?.label ?? 'No limit';
}

export function verdictMeta(id) {
  return VERDICTS.find((v) => v.id === id) ?? null;
}
