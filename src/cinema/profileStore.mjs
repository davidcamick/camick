export const PROFILE_STORAGE_KEY = 'camick.cinema.profiles.v1';
export const PROFILE_STORE_VERSION = 1;
export const MAX_PROFILES = 5;
export const MAX_RECENT_FILMS = 24;
export const MAX_SAVED_FILMS = 200;
export const PROFILE_AVATARS = ['crimson', 'indigo', 'gold', 'mint', 'rose'];
export const PROFILE_TASTES = ['all', 'nightlife', 'sports'];

const cleanName = (value) => typeof value === 'string'
  ? [...value.replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 24).join('')
  : '';
const validId = (value) => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value);
const validFilmId = (value) => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(value);
const plainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const cleanFilmIds = (value, max) => Array.isArray(value)
  ? [...new Set(value.filter(validFilmId))].slice(0, max)
  : [];

export function createDefaultProfileState() {
  return {
    version: PROFILE_STORE_VERSION,
    profiles: [
      { id: 'all-access', name: 'All access', avatar: 'crimson', taste: 'all', savedIds: [], recentlyPlayedIds: [] },
      { id: 'after-hours', name: 'After hours', avatar: 'indigo', taste: 'nightlife', savedIds: [], recentlyPlayedIds: [] },
      { id: 'sports', name: 'Sports', avatar: 'gold', taste: 'sports', savedIds: [], recentlyPlayedIds: [] },
    ],
    activeProfileId: null,
    settings: { autoplay: true, intro: true },
  };
}

/** Only the documented v1 fields cross the storage boundary. */
export function sanitizeProfileState(value) {
  if (!plainObject(value) || value.version !== PROFILE_STORE_VERSION || !Array.isArray(value.profiles)) {
    return createDefaultProfileState();
  }
  const seen = new Set();
  const profiles = [];
  for (const candidate of value.profiles) {
    if (profiles.length >= MAX_PROFILES) break;
    if (!plainObject(candidate) || !validId(candidate.id) || seen.has(candidate.id)) continue;
    const name = cleanName(candidate.name);
    if (!name) continue;
    seen.add(candidate.id);
    profiles.push({
      id: candidate.id,
      name,
      avatar: PROFILE_AVATARS.includes(candidate.avatar) ? candidate.avatar : 'crimson',
      taste: PROFILE_TASTES.includes(candidate.taste) ? candidate.taste : 'all',
      savedIds: cleanFilmIds(candidate.savedIds, MAX_SAVED_FILMS),
      recentlyPlayedIds: cleanFilmIds(candidate.recentlyPlayedIds, MAX_RECENT_FILMS),
    });
  }
  if (!profiles.length) return createDefaultProfileState();
  return {
    version: PROFILE_STORE_VERSION,
    profiles,
    activeProfileId: profiles.some((profile) => profile.id === value.activeProfileId) ? value.activeProfileId : null,
    settings: {
      autoplay: typeof value.settings?.autoplay === 'boolean' ? value.settings.autoplay : true,
      intro: typeof value.settings?.intro === 'boolean' ? value.settings.intro : true,
    },
  };
}

export function parseProfileState(raw) {
  if (!raw) return createDefaultProfileState();
  try {
    return sanitizeProfileState(JSON.parse(raw));
  } catch {
    return createDefaultProfileState();
  }
}

export function readProfileState(storage) {
  try {
    if (!storage || typeof storage.getItem !== 'function') throw new Error('Storage unavailable');
    return { state: parseProfileState(storage.getItem(PROFILE_STORAGE_KEY)), storageAvailable: true };
  } catch {
    return { state: createDefaultProfileState(), storageAvailable: false };
  }
}

export function writeProfileState(storage, state) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return false;
    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(sanitizeProfileState(state)));
    return true;
  } catch {
    return false;
  }
}

export function createProfileId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return `viewer-${globalThis.crypto.randomUUID()}`;
  return `viewer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

/** Pure operations make profile boundaries and persistence behavior testable. */
export function reduceProfileState(state, action) {
  switch (action.type) {
    case 'select':
      return state.profiles.some((profile) => profile.id === action.id)
        ? { ...state, activeProfileId: action.id }
        : state;
    case 'switch':
      return { ...state, activeProfileId: null };
    case 'add': {
      if (state.profiles.length >= MAX_PROFILES) throw new Error('You can have up to five profiles on this device.');
      const name = cleanName(action.profile?.name);
      if (!name) throw new Error('Give this profile a name.');
      const id = action.id;
      if (!validId(id) || state.profiles.some((profile) => profile.id === id)) throw new Error('Could not create this profile. Please try again.');
      const profile = {
        id,
        name,
        avatar: PROFILE_AVATARS.includes(action.profile.avatar) ? action.profile.avatar : 'crimson',
        taste: PROFILE_TASTES.includes(action.profile.taste) ? action.profile.taste : 'all',
        savedIds: [],
        recentlyPlayedIds: [],
      };
      return { ...state, profiles: [...state.profiles, profile] };
    }
    case 'update': {
      if (!state.profiles.some((profile) => profile.id === action.id)) return state;
      const changes = plainObject(action.changes) ? action.changes : {};
      if ('name' in changes && !cleanName(changes.name)) throw new Error('Give this profile a name.');
      return {
        ...state,
        profiles: state.profiles.map((profile) => profile.id === action.id ? {
          ...profile,
          name: 'name' in changes ? cleanName(changes.name) : profile.name,
          avatar: PROFILE_AVATARS.includes(changes.avatar) ? changes.avatar : profile.avatar,
          taste: PROFILE_TASTES.includes(changes.taste) ? changes.taste : profile.taste,
        } : profile),
      };
    }
    case 'delete': {
      if (!state.profiles.some((profile) => profile.id === action.id)) return state;
      if (state.profiles.length === 1) throw new Error('Keep at least one profile on this device.');
      return {
        ...state,
        profiles: state.profiles.filter((profile) => profile.id !== action.id),
        activeProfileId: state.activeProfileId === action.id ? null : state.activeProfileId,
      };
    }
    case 'toggleSaved': {
      if (!state.activeProfileId || !validFilmId(action.filmId)) return state;
      return {
        ...state,
        profiles: state.profiles.map((profile) => {
          if (profile.id !== state.activeProfileId) return profile;
          const savedIds = profile.savedIds.includes(action.filmId)
            ? profile.savedIds.filter((id) => id !== action.filmId)
            : [action.filmId, ...profile.savedIds].slice(0, MAX_SAVED_FILMS);
          return { ...profile, savedIds };
        }),
      };
    }
    case 'played': {
      if (!state.activeProfileId || !validFilmId(action.filmId)) return state;
      return {
        ...state,
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId ? {
          ...profile,
          recentlyPlayedIds: [action.filmId, ...profile.recentlyPlayedIds.filter((id) => id !== action.filmId)].slice(0, MAX_RECENT_FILMS),
        } : profile),
      };
    }
    case 'settings':
      return {
        ...state,
        settings: {
          autoplay: typeof action.updates?.autoplay === 'boolean' ? action.updates.autoplay : state.settings.autoplay,
          intro: typeof action.updates?.intro === 'boolean' ? action.updates.intro : state.settings.intro,
        },
      };
    default:
      return state;
  }
}
