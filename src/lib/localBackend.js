import { fileToDataUrl } from './image';

/**
 * Local browser fallback backend.
 *
 * This exists so the app is fully usable before Supabase keys are added: accounts,
 * couples, invite codes, favorites, votes, experiences and blocked places all work
 * and persist in localStorage on this device only. It is NOT a replacement for the
 * Supabase backend — it is clearly labelled as "local mode" throughout the UI.
 */

const STORE_KEY = 'latk.store.v1';
const SESSION_KEY = 'latk.session.v1';

function emptyStore() {
  return {
    users: [],
    couples: [],
    members: [],
    favorites: [],
    votes: [],
    experiences: [],
    blocked: [],
  };
}

function readStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object') return emptyStore();
    return { ...emptyStore(), ...parsed };
  } catch {
    return emptyStore();
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch (error) {
    if (String(error?.name) === 'QuotaExceededError') {
      throw new Error('This browser is out of storage. Remove a photo or two, then try again.');
    }
    throw error;
  }
}

function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function writeSession(session) {
  if (!session) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function fallbackHash(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) return fallbackHash(`${salt}:${password}`);
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), iterations: 120000, hash: 'SHA-256' },
    key,
    256
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const listeners = new Set();

function notify(session) {
  listeners.forEach((listener) => {
    try {
      listener(session);
    } catch {
      /* ignore listener errors */
    }
  });
}

function publicUser(user) {
  return user ? { id: user.id, email: user.email, name: user.name } : null;
}

function sessionFor(store, userId) {
  const user = store.users.find((u) => u.id === userId);
  return user ? { user: publicUser(user) } : null;
}

function currentSession() {
  const session = readSession();
  if (!session?.userId) return null;
  const store = readStore();
  return sessionFor(store, session.userId);
}

function requireUser() {
  const session = currentSession();
  if (!session) throw new Error('Please log in to continue.');
  return session.user;
}

function myMembership(store, userId) {
  return store.members.find((m) => m.userId === userId) || null;
}

function requireCouple(store, userId) {
  const membership = myMembership(store, userId);
  if (!membership) throw new Error('Create or join a couple space first.');
  const couple = store.couples.find((c) => c.id === membership.coupleId);
  if (!couple) throw new Error('That couple space no longer exists.');
  return couple;
}

function makeInviteCode(couples) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!couples.some((c) => c.inviteCode === code)) return code;
  }
  return `C${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/* ------------------------------------------------------------------ auth --- */

export async function authGetSession() {
  return currentSession();
}

export async function authSignUp({ email, password, name }) {
  const cleanEmail = normalizeEmail(email);
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Tell us your name first.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email address.');
  if (String(password || '').length < 6) throw new Error('Use at least 6 characters for your password.');

  const store = readStore();
  if (store.users.some((u) => u.email === cleanEmail)) {
    throw new Error('An account with that email already exists. Log in instead.');
  }

  const salt = uid();
  const user = {
    id: uid(),
    email: cleanEmail,
    name: cleanName,
    salt,
    passwordHash: await hashPassword(String(password), salt),
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  writeStore(store);
  writeSession({ userId: user.id });
  const session = { user: publicUser(user) };
  notify(session);
  return { session, needsConfirmation: false };
}

export async function authSignIn({ email, password }) {
  const cleanEmail = normalizeEmail(email);
  const store = readStore();
  const user = store.users.find((u) => u.email === cleanEmail);
  if (!user) throw new Error('That email and password do not match an account.');
  const hash = await hashPassword(String(password || ''), user.salt);
  if (hash !== user.passwordHash) throw new Error('That email and password do not match an account.');
  writeSession({ userId: user.id });
  const session = { user: publicUser(user) };
  notify(session);
  return session;
}

export async function authSignOut() {
  writeSession(null);
  notify(null);
}

export function authOnChange(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

/* ---------------------------------------------------------------- couple --- */

export async function getCouple() {
  const user = requireUser();
  const store = readStore();
  const membership = myMembership(store, user.id);
  if (!membership) return null;
  const couple = store.couples.find((c) => c.id === membership.coupleId);
  if (!couple) return null;

  const members = store.members
    .filter((m) => m.coupleId === couple.id)
    .map((m) => {
      const member = store.users.find((u) => u.id === m.userId);
      return {
        id: m.userId,
        name: member?.name || 'Partner',
        joinedAt: m.joinedAt,
        isYou: m.userId === user.id,
      };
    })
    .sort((a, b) => String(a.joinedAt).localeCompare(String(b.joinedAt)));

  return {
    couple: {
      id: couple.id,
      name: couple.name,
      inviteCode: couple.inviteCode,
      createdBy: couple.createdBy,
      createdAt: couple.createdAt,
    },
    members,
    partner: members.find((m) => !m.isYou) || null,
  };
}

export async function createCouple(name) {
  const user = requireUser();
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) throw new Error('Give your couple space a name (at least 2 characters).');

  const store = readStore();
  if (myMembership(store, user.id)) throw new Error('You are already in a couple space.');

  const couple = {
    id: uid(),
    name: cleanName.slice(0, 60),
    inviteCode: makeInviteCode(store.couples),
    createdBy: user.id,
    createdAt: new Date().toISOString(),
  };
  store.couples.push(couple);
  store.members.push({ coupleId: couple.id, userId: user.id, joinedAt: new Date().toISOString() });
  writeStore(store);
  return couple;
}

export async function joinCouple(code) {
  const user = requireUser();
  const cleanCode = String(code || '').trim().toUpperCase();
  if (cleanCode.length < 4) throw new Error('Enter the 6-character invite code your partner shared.');

  const store = readStore();
  const existing = myMembership(store, user.id);
  if (existing) {
    const existingCouple = store.couples.find((c) => c.id === existing.coupleId);
    if (existingCouple?.inviteCode === cleanCode) return existingCouple;
    throw new Error('You are already in a couple space. Leave it first to join another.');
  }

  const couple = store.couples.find((c) => c.inviteCode === cleanCode);
  if (!couple) throw new Error('No couple space matches that invite code.');

  const members = store.members.filter((m) => m.coupleId === couple.id);
  if (members.length >= 2) throw new Error('That couple space already has two members.');

  store.members.push({ coupleId: couple.id, userId: user.id, joinedAt: new Date().toISOString() });
  writeStore(store);
  return couple;
}

export async function renameCouple(name) {
  const user = requireUser();
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) throw new Error('Give your couple space a name (at least 2 characters).');
  const store = readStore();
  const couple = requireCouple(store, user.id);
  couple.name = cleanName.slice(0, 60);
  writeStore(store);
  return couple;
}

export async function leaveCouple() {
  const user = requireUser();
  const store = readStore();
  const membership = myMembership(store, user.id);
  if (!membership) return;
  const coupleId = membership.coupleId;
  store.members = store.members.filter((m) => m.userId !== user.id);
  const remaining = store.members.filter((m) => m.coupleId === coupleId);
  if (remaining.length === 0) {
    store.couples = store.couples.filter((c) => c.id !== coupleId);
    store.favorites = store.favorites.filter((f) => f.coupleId !== coupleId);
    store.votes = store.votes.filter((v) => v.coupleId !== coupleId);
    store.experiences = store.experiences.filter((e) => e.coupleId !== coupleId);
    store.blocked = store.blocked.filter((b) => b.coupleId !== coupleId);
  }
  writeStore(store);
}

/* ------------------------------------------------------------- favorites --- */

function mapFavorite(row) {
  return { ...row };
}

export async function listFavorites() {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  return store.favorites
    .filter((f) => f.coupleId === couple.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map(mapFavorite);
}

export async function addFavorite(place, collection = 'Wishlist') {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  if (!place?.placeId) throw new Error('This place cannot be saved because it has no Google place ID.');

  const existing = store.favorites.find((f) => f.coupleId === couple.id && f.placeId === place.placeId);
  if (existing) {
    existing.collection = collection || existing.collection;
    writeStore(store);
    return existing;
  }

  const favorite = {
    id: uid(),
    coupleId: couple.id,
    placeId: place.placeId,
    name: place.name,
    address: place.address || '',
    rating: place.rating ?? null,
    priceLevel: place.priceLevel ?? null,
    priceLabel: place.priceLabel ?? null,
    category: place.category ?? null,
    lat: place.lat ?? null,
    lng: place.lng ?? null,
    photoUrl: place.photoUrl ?? null,
    mapsUrl: place.mapsUrl ?? null,
    collection: collection || 'Wishlist',
    savedBy: user.id,
    savedByName: user.name,
    createdAt: new Date().toISOString(),
  };
  store.favorites.push(favorite);
  writeStore(store);
  return favorite;
}

export async function removeFavorite(id) {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  store.favorites = store.favorites.filter((f) => !(f.id === id && f.coupleId === couple.id));
  writeStore(store);
}

export async function updateFavorite(id, patch) {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  const favorite = store.favorites.find((f) => f.id === id && f.coupleId === couple.id);
  if (!favorite) throw new Error('That saved place could not be found.');
  if (patch.collection) favorite.collection = patch.collection;
  writeStore(store);
  return favorite;
}

/* ----------------------------------------------------------------- votes --- */

export async function listVotes() {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  return store.votes.filter((v) => v.coupleId === couple.id);
}

export async function setVote(place, value) {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  if (!place?.placeId) throw new Error('This place cannot be voted on.');

  const index = store.votes.findIndex(
    (v) => v.coupleId === couple.id && v.placeId === place.placeId && v.userId === user.id
  );

  if (!value) {
    if (index >= 0) store.votes.splice(index, 1);
    writeStore(store);
    return null;
  }

  const row = {
    id: index >= 0 ? store.votes[index].id : uid(),
    coupleId: couple.id,
    placeId: place.placeId,
    name: place.name,
    address: place.address || '',
    rating: place.rating ?? null,
    priceLabel: place.priceLabel ?? null,
    category: place.category ?? null,
    lat: place.lat ?? null,
    lng: place.lng ?? null,
    photoUrl: place.photoUrl ?? null,
    mapsUrl: place.mapsUrl ?? null,
    userId: user.id,
    userName: user.name,
    value,
    updatedAt: new Date().toISOString(),
  };
  if (index >= 0) store.votes[index] = row;
  else store.votes.push(row);
  writeStore(store);
  return row;
}

/* ----------------------------------------------------------- experiences --- */

export async function listExperiences() {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  return store.experiences
    .filter((e) => e.coupleId === couple.id)
    .sort((a, b) => {
      const byDate = String(b.visitedOn).localeCompare(String(a.visitedOn));
      return byDate !== 0 ? byDate : String(b.createdAt).localeCompare(String(a.createdAt));
    });
}

export async function addExperience(input) {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  const experience = {
    id: uid(),
    coupleId: couple.id,
    placeId: input.placeId || null,
    name: String(input.name || '').trim(),
    visitedOn: input.visitedOn,
    rating: Number(input.rating) || 0,
    foodQuality: Number(input.foodQuality) || 0,
    affordability: Number(input.affordability) || 0,
    ambiance: Number(input.ambiance) || 0,
    notes: String(input.notes || '').trim(),
    photos: Array.isArray(input.photos) ? input.photos.slice(0, 4) : [],
    verdict: input.verdict || 'again',
    spend: input.spend == null || input.spend === '' ? null : Number(input.spend),
    cuisine: input.cuisine || null,
    createdBy: user.id,
    createdByName: user.name,
    createdAt: new Date().toISOString(),
  };
  if (!experience.name) throw new Error('Add the restaurant name.');
  if (!experience.visitedOn) throw new Error('Pick the date you visited.');
  store.experiences.push(experience);
  writeStore(store);
  return experience;
}

export async function deleteExperience(id) {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  store.experiences = store.experiences.filter((e) => !(e.id === id && e.coupleId === couple.id));
  writeStore(store);
}

/* --------------------------------------------------------------- blocked --- */

export async function listBlocked() {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  return store.blocked
    .filter((b) => b.coupleId === couple.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function blockPlace(place, reason = 'never_again') {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  if (!place?.placeId) throw new Error('This place cannot be blocked.');

  const existing = store.blocked.find((b) => b.coupleId === couple.id && b.placeId === place.placeId);
  if (existing) {
    existing.reason = reason;
    writeStore(store);
    return existing;
  }

  const row = {
    id: uid(),
    coupleId: couple.id,
    placeId: place.placeId,
    name: place.name,
    reason,
    createdBy: user.id,
    createdByName: user.name,
    createdAt: new Date().toISOString(),
  };
  store.blocked.push(row);
  writeStore(store);
  return row;
}

export async function unblockPlace(id) {
  const user = requireUser();
  const store = readStore();
  const couple = requireCouple(store, user.id);
  store.blocked = store.blocked.filter((b) => !(b.id === id && b.coupleId === couple.id));
  writeStore(store);
}

/* ---------------------------------------------------------------- photos --- */

export async function uploadPhoto(file) {
  return fileToDataUrl(file);
}
