import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  PROFILE_STORAGE_KEY,
  createProfileId,
  parseProfileState,
  readProfileState,
  reduceProfileState,
  writeProfileState,
} from './profileStore.mjs';

const ProfileContext = createContext(null);

function getStorage() {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function ProfileProvider({ children }) {
  const [storage] = useState(getStorage);
  const [initial] = useState(() => readProfileState(storage));
  const [state, setState] = useState(initial.state);
  // Profiles persist, but each visit starts at the chooser. Selection is tab-local.
  const [viewerId, setViewerId] = useState(null);
  const [entryPending, setEntryPending] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(initial.storageAvailable);
  const stateRef = useRef(state);
  // One welcome per tab visit, independent of which profile is selected.
  // Consume it on entry so choosing Switch profiles also counts as seeing it.
  const welcomeSeen = useRef(false);

  // Persist a sanitized initial state, repairing invalid JSON without losing the session.
  useEffect(() => {
    setStorageAvailable(writeProfileState(storage, stateRef.current));
  }, [storage]);

  // Keep another open portfolio tab in sync without causing write/event loops.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.storageArea !== storage || (event.key !== PROFILE_STORAGE_KEY && event.key !== null)) return;
      const next = { ...parseProfileState(event.newValue), activeProfileId: stateRef.current.activeProfileId };
      if (!next.profiles.some((profile) => profile.id === next.activeProfileId)) next.activeProfileId = null;
      stateRef.current = next;
      setState(next);
      setViewerId((current) => next.profiles.some((profile) => profile.id === current) ? current : null);
      setStorageAvailable(true);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [storage]);

  const dispatch = useCallback((action) => {
    const next = reduceProfileState(stateRef.current, action);
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
    setStorageAvailable(writeProfileState(storage, next));
  }, [storage]);

  const selectProfile = useCallback((id) => {
    if (!stateRef.current.profiles.some((profile) => profile.id === id)) return;
    dispatch({ type: 'select', id });
    setViewerId(id);
    setEntryPending(!welcomeSeen.current);
    welcomeSeen.current = true;
  }, [dispatch]);
  const continueProfile = useCallback(() => setEntryPending(false), []);
  const switchProfile = useCallback(() => {
    setEntryPending(false);
    setViewerId(null);
    dispatch({ type: 'switch' });
  }, [dispatch]);
  const addProfile = useCallback((profile) => {
    const id = createProfileId();
    dispatch({ type: 'add', id, profile });
    return id;
  }, [dispatch]);
  const updateProfile = useCallback((id, changes) => dispatch({ type: 'update', id, changes }), [dispatch]);
  const deleteProfile = useCallback((id) => {
    dispatch({ type: 'delete', id });
    setViewerId((current) => current === id ? null : current);
  }, [dispatch]);
  const toggleSaved = useCallback((filmId) => dispatch({ type: 'toggleSaved', filmId }), [dispatch]);
  const markPlayed = useCallback((filmId) => dispatch({ type: 'played', filmId }), [dispatch]);
  const setSettings = useCallback((updates) => dispatch({ type: 'settings', updates }), [dispatch]);

  const activeProfile = state.profiles.find((profile) => profile.id === viewerId) || null;
  const savedFilmIds = activeProfile?.savedIds || [];
  const recentFilmIds = activeProfile?.recentlyPlayedIds || [];
  const isSaved = useCallback((filmId) => Boolean(activeProfile?.savedIds.includes(filmId)), [activeProfile]);

  const value = useMemo(() => ({
    profiles: state.profiles,
    activeProfile,
    entryPending,
    continueProfile,
    selectProfile,
    switchProfile,
    addProfile,
    updateProfile,
    deleteProfile,
    toggleSaved,
    isSaved,
    markPlayed,
    savedFilmIds,
    recentFilmIds,
    settings: state.settings,
    setSettings,
    storageAvailable,
  }), [state.profiles, state.settings, activeProfile, entryPending, continueProfile, selectProfile, switchProfile, addProfile, updateProfile, deleteProfile, toggleSaved, isSaved, markPlayed, savedFilmIds, recentFilmIds, setSettings, storageAvailable]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfiles() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfiles must be used inside ProfileProvider.');
  return value;
}

export default ProfileProvider;
