import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, hasSupabase } from './config';

/** Null in local mode so this module never throws when Supabase is unconfigured. */
export const supabase = hasSupabase
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

function client() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

function mapUser(user) {
  if (!user) return null;
  const fallbackName = (user.email || 'Partner').split('@')[0];
  return {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.display_name || fallbackName,
  };
}

async function requireUser() {
  const { data, error } = await client().auth.getSession();
  if (error) throw new Error(error.message);
  const user = data?.session?.user;
  if (!user) throw new Error('Please log in to continue.');
  return mapUser(user);
}

async function requireCoupleId() {
  const user = await requireUser();
  const { data, error } = await client()
    .from('couple_members')
    .select('couple_id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Create or join a couple space first.');
  return data.couple_id;
}

function num(value) {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fail(error, fallback) {
  if (error) throw new Error(error.message || fallback);
}

/* ------------------------------------------------------------------ auth --- */

export async function authGetSession() {
  const { data, error } = await client().auth.getSession();
  if (error) return null;
  const user = data?.session?.user;
  return user ? { user: mapUser(user) } : null;
}

export async function authSignUp({ email, password, name }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Tell us your name first.');
  if (String(password || '').length < 6) throw new Error('Use at least 6 characters for your password.');

  const { data, error } = await client().auth.signUp({
    email: String(email || '').trim().toLowerCase(),
    password: String(password),
    options: { data: { display_name: cleanName } },
  });
  if (error) throw new Error(error.message);

  if (!data.session) {
    return { session: null, needsConfirmation: true };
  }
  return { session: { user: mapUser(data.session.user) }, needsConfirmation: false };
}

export async function authSignIn({ email, password }) {
  const { data, error } = await client().auth.signInWithPassword({
    email: String(email || '').trim().toLowerCase(),
    password: String(password),
  });
  if (error) {
    if (/invalid login credentials/i.test(error.message)) {
      throw new Error('That email and password do not match an account.');
    }
    if (/email not confirmed/i.test(error.message)) {
      throw new Error('Confirm your email address first — check your inbox for the link.');
    }
    throw new Error(error.message);
  }
  return { user: mapUser(data.user) };
}

export async function authSignOut() {
  const { error } = await client().auth.signOut();
  if (error) throw new Error(error.message);
}

export function authOnChange(callback) {
  const { data } = client().auth.onAuthStateChange((_event, session) => {
    callback(session?.user ? { user: mapUser(session.user) } : null);
  });
  return () => data?.subscription?.unsubscribe?.();
}

/* ---------------------------------------------------------------- couple --- */

export async function getCouple() {
  const user = await requireUser();
  const { data: membership, error } = await client()
    .from('couple_members')
    .select('couple_id')
    .eq('user_id', user.id)
    .maybeSingle();
  fail(error, 'Could not load your couple space.');
  if (!membership) return null;

  const [{ data: couple, error: coupleError }, { data: memberRows, error: membersError }] = await Promise.all([
    client()
      .from('couples')
      .select('id, name, invite_code, created_by, created_at')
      .eq('id', membership.couple_id)
      .maybeSingle(),
    client()
      .from('couple_members')
      .select('user_id, joined_at, profiles(display_name)')
      .eq('couple_id', membership.couple_id),
  ]);
  fail(coupleError, 'Could not load your couple space.');
  fail(membersError, 'Could not load your couple members.');
  if (!couple) return null;

  const members = (memberRows || [])
    .map((row) => ({
      id: row.user_id,
      name: row.profiles?.display_name || 'Partner',
      joinedAt: row.joined_at,
      isYou: row.user_id === user.id,
    }))
    .sort((a, b) => String(a.joinedAt).localeCompare(String(b.joinedAt)));

  return {
    couple: {
      id: couple.id,
      name: couple.name,
      inviteCode: couple.invite_code,
      createdBy: couple.created_by,
      createdAt: couple.created_at,
    },
    members,
    partner: members.find((m) => !m.isYou) || null,
  };
}

export async function createCouple(name) {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) throw new Error('Give your couple space a name (at least 2 characters).');
  const { error } = await client().rpc('create_couple', { p_name: cleanName });
  if (error) throw new Error(error.message);
  const state = await getCouple();
  return state?.couple ?? null;
}

export async function joinCouple(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (cleanCode.length < 4) throw new Error('Enter the 6-character invite code your partner shared.');
  const { error } = await client().rpc('join_couple', { p_code: cleanCode });
  if (error) throw new Error(error.message);
  const state = await getCouple();
  return state?.couple ?? null;
}

export async function renameCouple(name) {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) throw new Error('Give your couple space a name (at least 2 characters).');
  const coupleId = await requireCoupleId();
  const { error } = await client().from('couples').update({ name: cleanName }).eq('id', coupleId);
  fail(error, 'Could not rename your couple space.');
  return { name: cleanName };
}

export async function leaveCouple() {
  const { error } = await client().rpc('leave_couple');
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------- favorites --- */

function mapFavorite(row) {
  return {
    id: row.id,
    coupleId: row.couple_id,
    placeId: row.place_id,
    name: row.name,
    address: row.address || '',
    rating: num(row.rating),
    priceLevel: row.price_level || null,
    priceLabel: row.price_label || null,
    category: row.category || null,
    lat: num(row.lat),
    lng: num(row.lng),
    photoUrl: row.photo_url || null,
    mapsUrl: row.maps_url || null,
    collection: row.collection || 'Wishlist',
    savedBy: row.saved_by,
    savedByName: row.saved_by_name || 'Partner',
    createdAt: row.created_at,
  };
}

export async function listFavorites() {
  const coupleId = await requireCoupleId();
  const { data, error } = await client()
    .from('favorites')
    .select('*')
    .eq('couple_id', coupleId)
    .order('created_at', { ascending: false });
  fail(error, 'Could not load your favorites.');
  return (data || []).map(mapFavorite);
}

export async function addFavorite(place, collection = 'Wishlist') {
  const user = await requireUser();
  const coupleId = await requireCoupleId();
  if (!place?.placeId) throw new Error('This place cannot be saved because it has no Google place ID.');

  const { data, error } = await client()
    .from('favorites')
    .upsert(
      {
        couple_id: coupleId,
        place_id: place.placeId,
        name: place.name,
        address: place.address || null,
        rating: place.rating ?? null,
        price_level: place.priceLevel ?? null,
        price_label: place.priceLabel ?? null,
        category: place.category ?? null,
        lat: place.lat ?? null,
        lng: place.lng ?? null,
        photo_url: place.photoUrl ?? null,
        maps_url: place.mapsUrl ?? null,
        collection: collection || 'Wishlist',
        saved_by: user.id,
        saved_by_name: user.name,
      },
      { onConflict: 'couple_id,place_id' }
    )
    .select()
    .single();
  fail(error, 'Could not save this place.');
  return mapFavorite(data);
}

export async function removeFavorite(id) {
  const coupleId = await requireCoupleId();
  const { error } = await client().from('favorites').delete().eq('id', id).eq('couple_id', coupleId);
  fail(error, 'Could not remove this saved place.');
}

export async function updateFavorite(id, patch) {
  const coupleId = await requireCoupleId();
  const update = {};
  if (patch.collection) update.collection = patch.collection;
  const { data, error } = await client()
    .from('favorites')
    .update(update)
    .eq('id', id)
    .eq('couple_id', coupleId)
    .select()
    .single();
  fail(error, 'Could not update this saved place.');
  return mapFavorite(data);
}

/* ----------------------------------------------------------------- votes --- */

function mapVote(row) {
  return {
    id: row.id,
    coupleId: row.couple_id,
    placeId: row.place_id,
    name: row.name,
    address: row.address || '',
    rating: num(row.rating),
    priceLabel: row.price_label || null,
    category: row.category || null,
    lat: num(row.lat),
    lng: num(row.lng),
    photoUrl: row.photo_url || null,
    mapsUrl: row.maps_url || null,
    userId: row.user_id,
    userName: row.user_name || 'Partner',
    value: Number(row.value) || 0,
    updatedAt: row.updated_at,
  };
}

export async function listVotes() {
  const coupleId = await requireCoupleId();
  const { data, error } = await client().from('restaurant_votes').select('*').eq('couple_id', coupleId);
  fail(error, 'Could not load your votes.');
  return (data || []).map(mapVote);
}

export async function setVote(place, value) {
  const user = await requireUser();
  const coupleId = await requireCoupleId();
  if (!place?.placeId) throw new Error('This place cannot be voted on.');

  if (!value) {
    const { error } = await client()
      .from('restaurant_votes')
      .delete()
      .eq('couple_id', coupleId)
      .eq('place_id', place.placeId)
      .eq('user_id', user.id);
    fail(error, 'Could not clear that vote.');
    return null;
  }

  const { data, error } = await client()
    .from('restaurant_votes')
    .upsert(
      {
        couple_id: coupleId,
        place_id: place.placeId,
        name: place.name,
        address: place.address || null,
        rating: place.rating ?? null,
        price_label: place.priceLabel ?? null,
        category: place.category ?? null,
        lat: place.lat ?? null,
        lng: place.lng ?? null,
        photo_url: place.photoUrl ?? null,
        maps_url: place.mapsUrl ?? null,
        user_id: user.id,
        user_name: user.name,
        value,
      },
      { onConflict: 'couple_id,place_id,user_id' }
    )
    .select()
    .single();
  fail(error, 'Could not save that vote.');
  return mapVote(data);
}

/* ----------------------------------------------------------- experiences --- */

function mapExperience(row) {
  return {
    id: row.id,
    coupleId: row.couple_id,
    placeId: row.place_id || null,
    name: row.name,
    visitedOn: row.visited_on,
    rating: Number(row.rating) || 0,
    foodQuality: Number(row.food_quality) || 0,
    affordability: Number(row.affordability) || 0,
    ambiance: Number(row.ambiance) || 0,
    notes: row.notes || '',
    photos: Array.isArray(row.photos) ? row.photos : [],
    verdict: row.verdict || 'again',
    spend: num(row.spend),
    cuisine: row.cuisine || null,
    createdBy: row.created_by,
    createdByName: row.created_by_name || 'Partner',
    createdAt: row.created_at,
  };
}

export async function listExperiences() {
  const coupleId = await requireCoupleId();
  const { data, error } = await client()
    .from('food_experiences')
    .select('*')
    .eq('couple_id', coupleId)
    .order('visited_on', { ascending: false })
    .order('created_at', { ascending: false });
  fail(error, 'Could not load your date journal.');
  return (data || []).map(mapExperience);
}

export async function addExperience(input) {
  const user = await requireUser();
  const coupleId = await requireCoupleId();
  if (!String(input.name || '').trim()) throw new Error('Add the restaurant name.');
  if (!input.visitedOn) throw new Error('Pick the date you visited.');

  const { data, error } = await client()
    .from('food_experiences')
    .insert({
      couple_id: coupleId,
      place_id: input.placeId || null,
      name: String(input.name).trim(),
      visited_on: input.visitedOn,
      rating: Number(input.rating) || 0,
      food_quality: Number(input.foodQuality) || 0,
      affordability: Number(input.affordability) || 0,
      ambiance: Number(input.ambiance) || 0,
      notes: String(input.notes || '').trim(),
      photos: Array.isArray(input.photos) ? input.photos.slice(0, 4) : [],
      verdict: input.verdict || 'again',
      spend: input.spend == null || input.spend === '' ? null : Number(input.spend),
      cuisine: input.cuisine || null,
      created_by: user.id,
      created_by_name: user.name,
    })
    .select()
    .single();
  fail(error, 'Could not save this food date.');
  return mapExperience(data);
}

export async function deleteExperience(id) {
  const coupleId = await requireCoupleId();
  const { error } = await client().from('food_experiences').delete().eq('id', id).eq('couple_id', coupleId);
  fail(error, 'Could not delete this food date.');
}

/* --------------------------------------------------------------- blocked --- */

function mapBlocked(row) {
  return {
    id: row.id,
    coupleId: row.couple_id,
    placeId: row.place_id,
    name: row.name,
    reason: row.reason || 'never_again',
    createdBy: row.created_by,
    createdByName: row.created_by_name || 'Partner',
    createdAt: row.created_at,
  };
}

export async function listBlocked() {
  const coupleId = await requireCoupleId();
  const { data, error } = await client()
    .from('blocked_places')
    .select('*')
    .eq('couple_id', coupleId)
    .order('created_at', { ascending: false });
  fail(error, 'Could not load your never-again list.');
  return (data || []).map(mapBlocked);
}

export async function blockPlace(place, reason = 'never_again') {
  const user = await requireUser();
  const coupleId = await requireCoupleId();
  if (!place?.placeId) throw new Error('This place cannot be blocked.');

  const { data, error } = await client()
    .from('blocked_places')
    .upsert(
      {
        couple_id: coupleId,
        place_id: place.placeId,
        name: place.name,
        reason,
        created_by: user.id,
        created_by_name: user.name,
      },
      { onConflict: 'couple_id,place_id' }
    )
    .select()
    .single();
  fail(error, 'Could not block this place.');
  return mapBlocked(data);
}

export async function unblockPlace(id) {
  const coupleId = await requireCoupleId();
  const { error } = await client().from('blocked_places').delete().eq('id', id).eq('couple_id', coupleId);
  fail(error, 'Could not unblock this place.');
}

/* ---------------------------------------------------------------- photos --- */

export async function uploadPhoto(file, coupleId) {
  if (!file) throw new Error('Choose a photo first.');
  const extension = (String(file.name || '').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${coupleId}/${crypto.randomUUID()}.${extension || 'jpg'}`;
  const { error } = await client()
    .storage.from('date-photos')
    .upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type || 'image/jpeg' });
  if (error) {
    throw new Error(
      `${error.message} — make sure the "date-photos" storage bucket and its couple policies exist (see supabase/schema.sql).`
    );
  }
  const { data } = client().storage.from('date-photos').getPublicUrl(path);
  return data.publicUrl;
}
