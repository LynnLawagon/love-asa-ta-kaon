import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { db } from './db';
import { useAuth } from './auth';

const CoupleContext = createContext(null);

const EMPTY = {
  loading: true,
  loadedFor: null,
  error: null,
  couple: null,
  members: [],
  partner: null,
  favorites: [],
  votes: [],
  experiences: [],
  blocked: [],
};

export function CoupleProvider({ children }) {
  const { user } = useAuth();
  const [state, setState] = useState({ ...EMPTY, loading: Boolean(user) });
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) {
      setState({ ...EMPTY, loading: false });
      return;
    }
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const coupleState = await db.getCouple();
      if (!coupleState) {
        setState({ ...EMPTY, loading: false, loadedFor: user.id });
        return;
      }
      const [favorites, votes, experiences, blocked] = await Promise.all([
        db.listFavorites(),
        db.listVotes(),
        db.listExperiences(),
        db.listBlocked(),
      ]);
      setState({
        loading: false,
        loadedFor: user.id,
        error: null,
        couple: coupleState.couple,
        members: coupleState.members,
        partner: coupleState.partner,
        favorites,
        votes,
        experiences,
        blocked,
      });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, loadedFor: user.id, error }));
    }
  }, [user?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const guard = useCallback(async (task) => {
    setBusy(true);
    try {
      return await task();
    } finally {
      setBusy(false);
    }
  }, []);

  const refreshFavorites = useCallback(async () => {
    const favorites = await db.listFavorites();
    setState((current) => ({ ...current, favorites }));
    return favorites;
  }, []);

  const refreshVotes = useCallback(async () => {
    const votes = await db.listVotes();
    setState((current) => ({ ...current, votes }));
    return votes;
  }, []);

  const refreshExperiences = useCallback(async () => {
    const experiences = await db.listExperiences();
    setState((current) => ({ ...current, experiences }));
    return experiences;
  }, []);

  const refreshBlocked = useCallback(async () => {
    const blocked = await db.listBlocked();
    setState((current) => ({ ...current, blocked }));
    return blocked;
  }, []);

  const createCouple = useCallback(
    (name) => guard(async () => {
      await db.createCouple(name);
      await loadAll();
    }),
    [guard, loadAll]
  );

  const joinCouple = useCallback(
    (code) => guard(async () => {
      await db.joinCouple(code);
      await loadAll();
    }),
    [guard, loadAll]
  );

  const leaveCouple = useCallback(
    () => guard(async () => {
      await db.leaveCouple();
      await loadAll();
    }),
    [guard, loadAll]
  );

  const renameCouple = useCallback(
    (name) => guard(async () => {
      await db.renameCouple(name);
      setState((current) => (current.couple ? { ...current, couple: { ...current.couple, name } } : current));
    }),
    [guard]
  );

  const addFavorite = useCallback(
    (place, collection) => guard(async () => {
      const favorite = await db.addFavorite(place, collection);
      await refreshFavorites();
      return favorite;
    }),
    [guard, refreshFavorites]
  );

  const removeFavorite = useCallback(
    (id) => guard(async () => {
      await db.removeFavorite(id);
      await refreshFavorites();
    }),
    [guard, refreshFavorites]
  );

  const moveFavorite = useCallback(
    (id, collection) => guard(async () => {
      await db.updateFavorite(id, { collection });
      await refreshFavorites();
    }),
    [guard, refreshFavorites]
  );

  const setVote = useCallback(
    (place, value) => guard(async () => {
      await db.setVote(place, value);
      await refreshVotes();
    }),
    [guard, refreshVotes]
  );

  const addExperience = useCallback(
    (input) => guard(async () => {
      const experience = await db.addExperience(input);
      await refreshExperiences();
      return experience;
    }),
    [guard, refreshExperiences]
  );

  const deleteExperience = useCallback(
    (id) => guard(async () => {
      await db.deleteExperience(id);
      await refreshExperiences();
    }),
    [guard, refreshExperiences]
  );

  const blockPlace = useCallback(
    (place, reason) => guard(async () => {
      const row = await db.blockPlace(place, reason);
      await refreshBlocked();
      return row;
    }),
    [guard, refreshBlocked]
  );

  const unblockPlace = useCallback(
    (id) => guard(async () => {
      await db.unblockPlace(id);
      await refreshBlocked();
    }),
    [guard, refreshBlocked]
  );

  const favoriteIds = useMemo(
    () => new Set(state.favorites.map((favorite) => favorite.placeId)),
    [state.favorites]
  );
  const blockedIds = useMemo(
    () => new Set(state.blocked.map((row) => row.placeId)),
    [state.blocked]
  );
  const blockedByPlaceId = useMemo(() => {
    const map = new Map();
    state.blocked.forEach((row) => map.set(row.placeId, row));
    return map;
  }, [state.blocked]);
  const favoriteByPlaceId = useMemo(() => {
    const map = new Map();
    state.favorites.forEach((favorite) => map.set(favorite.placeId, favorite));
    return map;
  }, [state.favorites]);

  const votesByPlace = useMemo(() => {
    const map = new Map();
    state.votes.forEach((vote) => {
      const entry = map.get(vote.placeId) || { votes: [], score: 0 };
      entry.votes.push(vote);
      entry.score += Number(vote.value) || 0;
      map.set(vote.placeId, entry);
    });
    map.forEach((entry) => {
      entry.agreed = entry.votes.filter((vote) => vote.value === 1).length >= 2;
    });
    return map;
  }, [state.votes]);

  const recentPlaceIds = useMemo(() => {
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const ids = new Set();
    state.experiences.forEach((experience) => {
      if (!experience.placeId) return;
      const when = new Date(`${experience.visitedOn}T12:00:00`).getTime();
      if (Number.isFinite(when) && when >= cutoff) ids.add(experience.placeId);
    });
    return ids;
  }, [state.experiences]);

  const myVote = useCallback(
    (placeId) => {
      if (!user) return 0;
      const entry = votesByPlace.get(placeId);
      const vote = entry?.votes.find((row) => row.userId === user.id);
      return vote?.value ?? 0;
    },
    [votesByPlace, user?.id]
  );

  const value = useMemo(
    () => ({
      ...state,
      loading: state.loading || (Boolean(user) && state.loadedFor !== user.id),
      busy,
      refresh: loadAll,
      createCouple,
      joinCouple,
      leaveCouple,
      renameCouple,
      addFavorite,
      removeFavorite,
      moveFavorite,
      setVote,
      addExperience,
      deleteExperience,
      blockPlace,
      unblockPlace,
      favoriteIds,
      favoriteByPlaceId,
      blockedIds,
      blockedByPlaceId,
      votesByPlace,
      recentPlaceIds,
      myVote,
      isFavorite: (placeId) => favoriteIds.has(placeId),
      isBlocked: (placeId) => blockedIds.has(placeId),
    }),
    [
      state,
      busy,
      loadAll,
      createCouple,
      joinCouple,
      leaveCouple,
      renameCouple,
      addFavorite,
      removeFavorite,
      moveFavorite,
      setVote,
      addExperience,
      deleteExperience,
      blockPlace,
      unblockPlace,
      favoriteIds,
      favoriteByPlaceId,
      blockedIds,
      blockedByPlaceId,
      votesByPlace,
      recentPlaceIds,
      myVote,
      user?.id,
    ]
  );

  return <CoupleContext.Provider value={value}>{children}</CoupleContext.Provider>;
}

export function useCouple() {
  const context = useContext(CoupleContext);
  if (!context) throw new Error('useCouple must be used inside CoupleProvider');
  return context;
}
